import React, { useMemo, useRef, useState } from "react";
import { CheckIcon, PencilIcon, VariableIcon, XIcon } from "lucide-react";
import PlaceholderExplorer from "@/components/common/PlaceholderExplorer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { PlaceholderGroup } from "@/lib/flow/placeholders";
import {
  BUILTIN_FLOW_PLACEHOLDERS,
  extractTemplateInputs,
  suggestUniquePlaceholderName,
} from "@/lib/image/placeholders";
import { useImageEditorStore } from "@/lib/image/state";
import { cn } from "@/lib/utils";

function getSamplePreview(
  sampleData: Record<string, unknown> | undefined,
  key: string
): string {
  if (!sampleData) return "";
  let val: unknown = sampleData[key];
  if (val === undefined && key.includes(".")) {
    let cur: unknown = sampleData;
    for (const part of key.split(".")) {
      if (cur == null || typeof cur !== "object") {
        cur = undefined;
        break;
      }
      cur = (cur as Record<string, unknown>)[part];
    }
    val = cur;
  }
  if (val === undefined || val === null) return "";
  if (Array.isArray(val)) return `[${val.length} items]`;
  const str = typeof val === "object" ? JSON.stringify(val) : String(val);
  return str.length > 26 ? `${str.slice(0, 26)}…` : str;
}

function sanitizeVarName(raw: string): string {
  return raw
    .trim()
    .replace(/^\{\{|\}\}$/g, "")
    .trim()
    .replace(/[^a-zA-Z0-9_.-]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export interface VariableFieldInputProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  multiline?: boolean;
  defaultVarName?: string;
  defaultSampleValue?: unknown;
  className?: string;
  rows?: number;
}

export function VariableFieldInput({
  value,
  onChange,
  placeholder,
  multiline,
  defaultVarName = "variable",
  className,
  rows = 2,
}: VariableFieldInputProps) {
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const selectionRef = useRef<{ start: number; end: number } | null>(null);
  const [editingVar, setEditingVar] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [customName, setCustomName] = useState("");

  const sampleData = useImageEditorStore((s) => s.template.sample_data);
  const layers = useImageEditorStore((s) => s.template.data?.layers);

  const variables = useMemo(() => {
    if (!value) return [];
    const matches = Array.from(
      value.matchAll(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g)
    );
    return Array.from(new Set(matches.map((m) => m[1])));
  }, [value]);

  const templateInputs = useMemo(
    () => extractTemplateInputs(layers || []),
    [layers]
  );

  const templateVarEntries = useMemo(
    () =>
      templateInputs.map((input) => {
        const samplePreview = getSamplePreview(sampleData, input.key);
        let fallbackPreview = "";
        if (!samplePreview) {
          if (input.isImage) {
            fallbackPreview = "Placeholder image";
          } else if (Array.isArray(input.fallbackValue)) {
            fallbackPreview = `[${input.fallbackValue.length} items]`;
          } else if (input.fallbackValue !== undefined) {
            fallbackPreview = String(input.fallbackValue);
          }
        }
        return {
          key: input.key,
          label: input.title,
          preview: samplePreview || fallbackPreview,
        };
      }),
    [templateInputs, sampleData]
  );

  const uniqueSuggestion = useMemo(
    () =>
      suggestUniquePlaceholderName(
        defaultVarName,
        templateInputs.map((t) => t.key)
      ),
    [defaultVarName, templateInputs]
  );

  const captureSelection = () => {
    const el = inputRef.current;
    if (!el) return;
    if (el.selectionStart !== null && el.selectionEnd !== null) {
      selectionRef.current = {
        start: el.selectionStart,
        end: el.selectionEnd,
      };
    }
  };

  const insertVariable = (rawVarName: string) => {
    const clean = sanitizeVarName(rawVarName) || defaultVarName;
    const token = `{{${clean}}}`;
    const sel = selectionRef.current;

    let nextValue: string;
    let nextCursorPos: number;

    if (sel && sel.start >= 0 && sel.start <= value.length) {
      const start = sel.start;
      const end = Math.min(Math.max(sel.end, start), value.length);
      const before = value.substring(0, start);
      const after = value.substring(end);
      nextValue = `${before}${token}${after}`;
      nextCursorPos = start + token.length;
    } else {
      nextValue = value ? `${value} ${token}` : token;
      nextCursorPos = nextValue.length;
    }

    onChange(nextValue);
    setPickerOpen(false);
    setCustomName("");
    selectionRef.current = { start: nextCursorPos, end: nextCursorPos };

    setTimeout(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursorPos, nextCursorPos);
      }
    }, 0);
  };

  const selectedSlug = useMemo(() => {
    const sel = selectionRef.current;
    if (!sel || sel.start === sel.end) return "";
    const selectedText = value.substring(sel.start, sel.end).trim();
    return sanitizeVarName(selectedText);
    // Re-evaluate when picker opens because selectionRef holds live cursor bounds.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, pickerOpen]);

  const placeholderGroups = useMemo<PlaceholderGroup[]>(() => {
    const createTarget = selectedSlug || uniqueSuggestion;
    const templatePlaceholders = [
      {
        label: selectedSlug ? `Wrap "${selectedSlug}"` : "New custom input",
        value: createTarget,
        description:
          "Creates a new input field on connected Generate Image blocks.",
      },
      ...templateVarEntries
        .filter((item) => item.key !== createTarget)
        .map((item) => ({
          label: item.label || item.key,
          value: item.key,
          description: item.preview ? `Sample: ${item.preview}` : undefined,
        })),
    ];

    const byGroup = (group: "Command User" | "Server" | "Channel") =>
      BUILTIN_FLOW_PLACEHOLDERS.filter((b) => b.group === group).map(
        (item) => ({
          label: item.label,
          value: item.key,
          description: `Auto-filled from the ${
            group === "Command User"
              ? "command user"
              : group === "Server"
              ? "server"
              : "channel"
          }.`,
        })
      );

    return [
      { label: "Template", placeholders: templatePlaceholders },
      { label: "User", placeholders: byGroup("Command User") },
      { label: "Server", placeholders: byGroup("Server") },
      { label: "Channel", placeholders: byGroup("Channel") },
    ];
  }, [selectedSlug, uniqueSuggestion, templateVarEntries]);

  const handleRename = (oldName: string) => {
    const clean = sanitizeVarName(renameVal);
    if (!clean || clean === oldName) {
      setEditingVar(null);
      return;
    }

    const regex = new RegExp(
      `\\{\\{\\s*${oldName.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}\\s*\\}\\}`,
      "g"
    );
    const nextVal = value.replace(regex, `{{${clean}}}`);
    onChange(nextVal);

    const currentSample =
      useImageEditorStore.getState().template.sample_data || {};
    const nextSample = { ...currentSample };
    if (nextSample[oldName] !== undefined) {
      nextSample[clean] = nextSample[oldName];
      delete nextSample[oldName];
      useImageEditorStore.getState().setSampleData(nextSample);
    }

    setEditingVar(null);
    setRenameVal("");
  };

  const handleRemove = (varName: string) => {
    const regex = new RegExp(
      `\\{\\{\\s*${varName.replace(/[-/\\^$*+?.()|[\]{}]/g, "\\$&")}\\s*\\}\\}`,
      "g"
    );
    const nextVal = value.replace(regex, "").trim();
    onChange(nextVal);
  };

  return (
    <div className="space-y-1.5">
      <div className="relative flex items-center">
        {multiline ? (
          <Textarea
            ref={inputRef as React.RefObject<HTMLTextAreaElement>}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onSelect={captureSelection}
            onKeyUp={captureSelection}
            onClick={captureSelection}
            placeholder={placeholder}
            rows={rows}
            className={cn("font-mono resize-none pr-9", className)}
          />
        ) : (
          <Input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onSelect={captureSelection}
            onKeyUp={captureSelection}
            onClick={captureSelection}
            placeholder={placeholder}
            className={cn("font-mono pr-9", className)}
          />
        )}
        <PlaceholderExplorer
          open={pickerOpen}
          onOpenChange={(open) => {
            if (open) captureSelection();
            setPickerOpen(open);
            if (!open) setCustomName("");
          }}
          placeholders={placeholderGroups}
          onSelect={(val) => insertVariable(val)}
          header={
            <div className="px-3 py-2 border-b flex items-center gap-2">
              <Input
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    const name =
                      sanitizeVarName(customName) ||
                      selectedSlug ||
                      uniqueSuggestion;
                    if (name) {
                      insertVariable(name);
                    }
                  }
                }}
                placeholder={`Custom input name (e.g. ${uniqueSuggestion})`}
                className="h-8 text-xs font-mono"
              />
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="h-8 px-2.5 text-xs shrink-0"
                onClick={() => {
                  const name =
                    sanitizeVarName(customName) ||
                    selectedSlug ||
                    uniqueSuggestion;
                  if (name) {
                    insertVariable(name);
                  }
                }}
              >
                Add
              </Button>
            </div>
          }
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onMouseDown={captureSelection}
            className={cn(
              "absolute right-1 text-muted-foreground hover:text-foreground",
              multiline ? "top-1.5 h-7 w-7" : "top-1/2 -translate-y-1/2 h-7 w-7"
            )}
            title="Insert placeholder"
            aria-label="Insert placeholder"
          >
            <VariableIcon className="h-4 w-4" />
          </Button>
        </PlaceholderExplorer>
      </div>

      {variables.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-xs text-muted-foreground">Variables:</span>
          {variables.map((v) => (
            <div key={v} className="inline-flex items-center">
              {editingVar === v ? (
                <div className="flex items-center gap-1 bg-background border border-input rounded px-1.5 py-0.5">
                  <input
                    type="text"
                    value={renameVal}
                    onChange={(e) => setRenameVal(e.target.value)}
                    className="h-4 text-xs font-mono w-24 bg-transparent outline-none text-foreground"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleRename(v);
                      if (e.key === "Escape") setEditingVar(null);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => handleRename(v)}
                    className="text-primary hover:text-primary/80"
                    title="Save name"
                  >
                    <CheckIcon className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingVar(null)}
                    className="text-muted-foreground hover:text-foreground"
                    title="Cancel"
                  >
                    <XIcon className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <Badge
                  variant="secondary"
                  className="text-xs font-mono py-0 px-1.5 h-5 flex items-center gap-1"
                >
                  <span>&#123;&#123;{v}&#125;&#125;</span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingVar(v);
                      setRenameVal(v);
                    }}
                    className="opacity-60 hover:opacity-100 text-muted-foreground hover:text-foreground ml-0.5"
                    title="Rename variable"
                  >
                    <PencilIcon className="h-2.5 w-2.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(v)}
                    className="opacity-60 hover:opacity-100 text-muted-foreground hover:text-destructive"
                    title="Remove variable"
                  >
                    <XIcon className="h-2.5 w-2.5" />
                  </button>
                </Badge>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
