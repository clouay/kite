import React, { useMemo, useRef, useState } from "react";
import {
  AlignCenterHorizontalIcon,
  AlignCenterVerticalIcon,
  AlignEndHorizontalIcon,
  AlignEndVerticalIcon,
  AlignStartHorizontalIcon,
  AlignStartVerticalIcon,
  BracesIcon,
  CheckIcon,
  MaximizeIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  DEFAULT_PLACEHOLDER_PHOTO,
  useImageEditorStore,
} from "@/lib/image/state";
import { Layer } from "@/lib/types/image.gen";
import { ColorInput } from "../ColorPicker";

export const FONT_OPTIONS = [
  { label: "Default Sans (Inter / System)", value: "inherit" },
  { label: "Inter", value: "Inter, sans-serif" },
  { label: "Roboto", value: "Roboto, sans-serif" },
  { label: "Poppins", value: "Poppins, sans-serif" },
  { label: "Montserrat", value: "Montserrat, sans-serif" },
  { label: "Oswald", value: "Oswald, sans-serif" },
  { label: "Bebas Neue", value: "'Bebas Neue', sans-serif" },
  { label: "Fira Code (Monospace)", value: "'Fira Code', monospace" },
  { label: "JetBrains Mono", value: "'JetBrains Mono', monospace" },
  { label: "Merriweather (Serif)", value: "Merriweather, serif" },
  { label: "Playfair Display", value: "'Playfair Display', serif" },
  { label: "Comic Neue", value: "'Comic Neue', sans-serif" },
  { label: "Orbitron (Gaming / Sci-Fi)", value: "Orbitron, sans-serif" },
  {
    label: "Press Start 2P (Retro 8-bit)",
    value: "'Press Start 2P', monospace",
  },
];

export function getClipPathForPolygon(shapeType?: string): string | undefined {
  switch (shapeType) {
    case "circle":
      return "circle(50% at 50% 50%)";
    case "hexagon":
      return "polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)";
    case "diamond":
      return "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)";
    case "star":
      return "polygon(50% 3%, 63% 36%, 98% 36%, 70% 57%, 81% 91%, 50% 70%, 19% 91%, 30% 57%, 2% 36%, 37% 36%)";
    default:
      return undefined;
  }
}

export function buildFillBackgroundStyle(
  layer: Layer,
  resolveColor: (c?: string, d?: string) => string
): { hasGrad: boolean; background: string } {
  const hasGrad =
    layer.fill_type === "solid"
      ? false
      : Boolean(
          layer.gradient &&
            layer.gradient.stops &&
            layer.gradient.stops.length > 0 &&
            (layer.fill_type === "gradient" ||
              layer.fill_type === "linear-gradient" ||
              !layer.fill_type)
        );

  const bgValue = hasGrad
    ? `linear-gradient(${layer.gradient!.angle ?? 90}deg, ${layer.gradient!.stops
        .map((s, idx) => {
          const num =
            typeof s.offset === "number"
              ? s.offset
              : parseFloat(s.offset as any) || 0;
          const offsetPct =
            num > 0 && num <= 1 ? `${Math.round(num * 100)}%` : `${num}%`;
          const fallbackColor = idx === 0 ? "#000000" : "#f26522";
          return `${resolveColor(s.color, fallbackColor)} ${offsetPct}`;
        })
        .join(", ")})`
    : resolveColor(
        layer.color,
        layer.type === "background" ? "#1e1f22" : "#2b2d31"
      );

  const isGlass = Boolean(layer.backdrop_blur && layer.backdrop_blur > 0);
  let finalBg = bgValue;
  if (isGlass && finalBg && !hasGrad) {
    // Convert opaque hex to translucent glass so backdrop blur shows through.
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(finalBg.trim())) {
      const hex = finalBg.trim().replace("#", "");
      const r = parseInt(
        hex.length === 3 ? hex[0] + hex[0] : hex.slice(0, 2),
        16
      );
      const g = parseInt(
        hex.length === 3 ? hex[1] + hex[1] : hex.slice(2, 4),
        16
      );
      const b = parseInt(
        hex.length === 3 ? hex[2] + hex[2] : hex.slice(4, 6),
        16
      );
      finalBg = `rgba(${r}, ${g}, ${b}, 0.25)`;
    }
  }

  return { hasGrad, background: finalBg };
}

interface CommonVariableEntry {
  key: string;
  group: string;
  preview: string;
}

const COMMON_VARIABLES: CommonVariableEntry[] = [
  { key: "user.username", group: "User", preview: "kite" },
  { key: "user.display_name", group: "User", preview: "Kite" },
  {
    key: "user.avatar",
    group: "User",
    preview: DEFAULT_PLACEHOLDER_PHOTO,
  },
  { key: "user.id", group: "User", preview: "123456789012345678" },
  { key: "guild.name", group: "Server", preview: "Kite Community" },
  { key: "guild.icon", group: "Server", preview: "/logo.png" },
  { key: "member_count", group: "Server", preview: "1428" },
  { key: "level", group: "Stats", preview: "42" },
  { key: "rank", group: "Stats", preview: "1" },
  { key: "xp", group: "Stats", preview: "1250" },
  { key: "max_xp", group: "Stats", preview: "2000" },
];

function collectSampleKeys(
  obj: Record<string, any> | undefined,
  prefix = ""
): Array<{ key: string; preview: string }> {
  if (!obj || typeof obj !== "object") return [];
  const results: Array<{ key: string; preview: string }> = [];

  for (const [k, v] of Object.entries(obj)) {
    const fullKey = prefix ? `${prefix}.${k}` : k;
    if (Array.isArray(v)) {
      results.push({
        key: fullKey,
        preview: `[${v.length} item${v.length === 1 ? "" : "s"}]`,
      });
    } else if (v !== null && typeof v === "object") {
      results.push(...collectSampleKeys(v, fullKey));
    } else {
      const str = v === undefined || v === null ? "" : String(v);
      results.push({
        key: fullKey,
        preview: str.length > 26 ? `${str.slice(0, 26)}…` : str,
      });
    }
  }

  return results;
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
  defaultSampleValue?: any;
  className?: string;
  rows?: number;
}

export function VariableFieldInput({
  value,
  onChange,
  placeholder,
  multiline,
  defaultVarName = "variable",
  defaultSampleValue,
  className,
  rows = 2,
}: VariableFieldInputProps) {
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
  const selectionRef = useRef<{ start: number; end: number } | null>(null);
  const [editingVar, setEditingVar] = useState<string | null>(null);
  const [renameVal, setRenameVal] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [varQuery, setVarQuery] = useState("");

  const sampleData = useImageEditorStore((s) => s.template.sample_data);

  const variables = useMemo(() => {
    if (!value) return [];
    const matches = Array.from(
      value.matchAll(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g)
    );
    return Array.from(new Set(matches.map((m) => m[1])));
  }, [value]);

  const templateVars = useMemo(
    () => collectSampleKeys(sampleData),
    [sampleData]
  );

  const normalizedQuery = varQuery.trim().toLowerCase();

  const filteredTemplateVars = useMemo(() => {
    if (!normalizedQuery) return templateVars;
    return templateVars.filter(
      (item) =>
        item.key.toLowerCase().includes(normalizedQuery) ||
        item.preview.toLowerCase().includes(normalizedQuery)
    );
  }, [templateVars, normalizedQuery]);

  const filteredCommonVars = useMemo(() => {
    const existingKeys = new Set(templateVars.map((t) => t.key.toLowerCase()));
    return COMMON_VARIABLES.filter((item) => {
      if (existingKeys.has(item.key.toLowerCase())) return false;
      if (!normalizedQuery) return true;
      return (
        item.key.toLowerCase().includes(normalizedQuery) ||
        item.group.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [templateVars, normalizedQuery]);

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

  const ensureSampleValue = (varName: string) => {
    const currentSample =
      useImageEditorStore.getState().template.sample_data || {};
    let fallback: any;
    if (/(avatar|icon|image|photo|banner|logo|pfp|thumbnail)/i.test(varName)) {
      fallback = DEFAULT_PLACEHOLDER_PHOTO;
    } else if (/(max_xp|max)/i.test(varName)) {
      fallback = 2000;
    } else if (/(xp|exp|score)/i.test(varName)) {
      fallback = 1250;
    } else if (/(level)/i.test(varName)) {
      fallback = 42;
    } else if (/(rank)/i.test(varName)) {
      fallback = 1;
    } else if (/(member_count|count|members)/i.test(varName)) {
      fallback = 500;
    } else {
      fallback =
        defaultSampleValue !== undefined
          ? defaultSampleValue
          : `Sample ${varName}`;
    }

    const parts = varName.split(".");
    if (parts.length === 1) {
      if (currentSample[varName] === undefined) {
        useImageEditorStore.getState().setSampleData({
          ...currentSample,
          [varName]: fallback,
        });
      }
    } else {
      const nextSample = JSON.parse(JSON.stringify(currentSample));
      let cur = nextSample;
      for (let i = 0; i < parts.length - 1; i++) {
        if (typeof cur[parts[i]] !== "object" || cur[parts[i]] === null) {
          cur[parts[i]] = {};
        }
        cur = cur[parts[i]];
      }
      const last = parts[parts.length - 1];
      if (cur[last] === undefined) {
        cur[last] = fallback;
        useImageEditorStore.getState().setSampleData(nextSample);
      }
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
    ensureSampleValue(clean);
    setPickerOpen(false);
    setVarQuery("");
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
  }, [value, pickerOpen]);

  const sanitizedQuery = useMemo(() => sanitizeVarName(varQuery), [varQuery]);

  const hasExactMatch = useMemo(() => {
    if (!sanitizedQuery) return false;
    const lower = sanitizedQuery.toLowerCase();
    return (
      templateVars.some((t) => t.key.toLowerCase() === lower) ||
      COMMON_VARIABLES.some((c) => c.key.toLowerCase() === lower)
    );
  }, [sanitizedQuery, templateVars]);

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
    } else {
      ensureSampleValue(clean);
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
        <Popover
          open={pickerOpen}
          onOpenChange={(open) => {
            if (open) captureSelection();
            setPickerOpen(open);
            if (!open) setVarQuery("");
          }}
        >
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onMouseDown={captureSelection}
              className={cn(
                "absolute right-1 text-muted-foreground hover:text-foreground",
                multiline
                  ? "top-1.5 h-7 w-7"
                  : "top-1/2 -translate-y-1/2 h-7 w-7"
              )}
              title="Insert variable placeholder {{name}}"
              aria-label="Insert variable"
            >
              <BracesIcon className="h-4 w-4" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-72 p-2 space-y-2 z-50">
            <div className="relative">
              <SearchIcon className="h-3.5 w-3.5 text-muted-foreground absolute left-2.5 top-1/2 -translate-y-1/2" />
              <Input
                value={varQuery}
                onChange={(e) => setVarQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (sanitizedQuery) {
                      insertVariable(sanitizedQuery);
                    } else if (filteredTemplateVars.length > 0) {
                      insertVariable(filteredTemplateVars[0].key);
                    } else if (filteredCommonVars.length > 0) {
                      insertVariable(filteredCommonVars[0].key);
                    }
                  }
                }}
                placeholder="Search or type variable..."
                className="h-8 pl-8 text-xs font-mono"
                autoFocus
              />
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-0.5">
              {selectedSlug && !varQuery.trim() && (
                <button
                  type="button"
                  onClick={() => insertVariable(selectedSlug)}
                  className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded bg-primary/10 hover:bg-primary/20 text-primary text-xs transition-colors"
                >
                  <span className="flex items-center gap-1.5 font-mono truncate">
                    <PlusIcon className="h-3.5 w-3.5 flex-none" />
                    <span className="truncate">
                      Wrap as &#123;&#123;{selectedSlug}&#125;&#125;
                    </span>
                  </span>
                </button>
              )}

              {filteredTemplateVars.length > 0 && (
                <div className="space-y-1">
                  <div className="px-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    In This Template
                  </div>
                  {filteredTemplateVars.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => insertVariable(item.key)}
                      className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded hover:bg-muted text-left transition-colors"
                    >
                      <span className="font-mono text-xs text-foreground truncate">
                        &#123;&#123;{item.key}&#125;&#125;
                      </span>
                      {item.preview && (
                        <span className="text-[11px] text-muted-foreground truncate max-w-[100px]">
                          {item.preview}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              )}

              {filteredCommonVars.length > 0 && (
                <div className="space-y-1">
                  <div className="px-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Common Variables
                  </div>
                  {filteredCommonVars.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => insertVariable(item.key)}
                      className="w-full flex items-center justify-between gap-2 px-2 py-1.5 rounded hover:bg-muted text-left transition-colors"
                    >
                      <span className="font-mono text-xs text-foreground truncate">
                        &#123;&#123;{item.key}&#125;&#125;
                      </span>
                      <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 rounded bg-muted/60 flex-none">
                        {item.group}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {sanitizedQuery && !hasExactMatch && (
                <button
                  type="button"
                  onClick={() => insertVariable(sanitizedQuery)}
                  className="w-full flex items-center gap-1.5 px-2 py-1.5 rounded bg-muted/60 hover:bg-muted text-foreground text-xs font-mono transition-colors"
                >
                  <PlusIcon className="h-3.5 w-3.5 flex-none text-primary" />
                  <span className="truncate">
                    Insert &#123;&#123;{sanitizedQuery}&#125;&#125;
                  </span>
                </button>
              )}

              {filteredTemplateVars.length === 0 &&
                filteredCommonVars.length === 0 &&
                !sanitizedQuery && (
                  <div className="px-2 py-3 text-center text-xs text-muted-foreground">
                    No matching variables. Type a name to insert it.
                  </div>
                )}
            </div>
          </PopoverContent>
        </Popover>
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

export function FontSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <Select value={value || "inherit"} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {FONT_OPTIONS.map((f) => (
          <SelectItem key={f.value} value={f.value}>
            <span
              style={{
                fontFamily: f.value !== "inherit" ? f.value : undefined,
              }}
            >
              {f.label}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function CornerRadiusControl({
  value,
  onChange,
  max = 120,
}: {
  value: number;
  onChange: (val: number) => void;
  max?: number;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs text-muted-foreground">Corner Radius</Label>
        <span className="text-xs text-muted-foreground font-mono">
          {value || 0}px
        </span>
      </div>
      <div className="flex items-center gap-3">
        <input
          type="range"
          min={0}
          max={max}
          step={1}
          value={value || 0}
          onChange={(e) => onChange(parseInt(e.target.value) || 0)}
          className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
        />
        <NumberInput
          min={0}
          max={max}
          value={value || 0}
          onChange={(val) => onChange(val)}
          className="w-16 h-8 text-xs font-mono text-center"
        />
      </div>
    </div>
  );
}

export function BorderControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const hasBorder = (layer.border_width || 0) > 0;
  return (
    <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/20">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium text-foreground">Border</Label>
          <div className="text-[11px] text-muted-foreground">
            Add an outline around this element
          </div>
        </div>
        <Switch
          checked={hasBorder}
          onCheckedChange={(checked) => {
            if (checked) {
              onUpdate({
                border_width:
                  layer.border_width && layer.border_width > 0
                    ? layer.border_width
                    : 2,
                border_color: layer.border_color || "#3f4147",
              });
            } else {
              onUpdate({ border_width: 0 });
            }
          }}
        />
      </div>

      {hasBorder && (
        <div className="pt-2 border-t border-border/40 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Width</Label>
              <span className="text-xs text-muted-foreground font-mono">
                {layer.border_width || 0}px
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={24}
                step={1}
                value={layer.border_width || 2}
                onChange={(e) =>
                  onUpdate({ border_width: parseInt(e.target.value) || 1 })
                }
                className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
              />
              <NumberInput
                min={0}
                max={40}
                value={layer.border_width || 2}
                onChange={(val) => onUpdate({ border_width: val })}
                className="w-16 h-8 text-xs font-mono text-center"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              Border Color
            </Label>
            <ColorInput
              value={layer.border_color || "#3f4147"}
              onChange={(border_color) => onUpdate({ border_color })}
              placeholder="#3f4147"
            />
          </div>

          {layer.type === "image" && (
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Border Style
              </Label>
              <Select
                value={layer.border_mode || "silhouette"}
                onValueChange={(val) => onUpdate({ border_mode: val })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="silhouette">
                    Silhouette (Hugs transparent graphic)
                  </SelectItem>
                  <SelectItem value="box">
                    Bounding Box (Outer frame)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function ShadowControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const hasShadow = (layer.shadow_blur || 0) > 0 || !!layer.shadow_color;
  return (
    <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/20">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium text-foreground">
            Drop Shadow
          </Label>
          <div className="text-[11px] text-muted-foreground">
            Soft shadow cast beneath this layer
          </div>
        </div>
        <Switch
          checked={hasShadow}
          onCheckedChange={(checked) => {
            if (checked) {
              onUpdate({
                shadow_blur:
                  layer.shadow_blur && layer.shadow_blur > 0
                    ? layer.shadow_blur
                    : 8,
                shadow_color: layer.shadow_color || "rgba(0, 0, 0, 0.5)",
              });
            } else {
              onUpdate({ shadow_blur: 0, shadow_color: undefined });
            }
          }}
        />
      </div>

      {hasShadow && (
        <div className="pt-2 border-t border-border/40 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">
                Blur Radius
              </Label>
              <span className="text-xs text-muted-foreground font-mono">
                {layer.shadow_blur || 0}px
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={40}
                step={1}
                value={layer.shadow_blur || 8}
                onChange={(e) =>
                  onUpdate({ shadow_blur: parseInt(e.target.value) || 1 })
                }
                className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
              />
              <NumberInput
                min={0}
                max={60}
                value={layer.shadow_blur || 8}
                onChange={(val) => onUpdate({ shadow_blur: val })}
                className="w-16 h-8 text-xs font-mono text-center"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              Shadow Color
            </Label>
            <ColorInput
              value={layer.shadow_color || "rgba(0, 0, 0, 0.5)"}
              onChange={(shadow_color) => onUpdate({ shadow_color })}
              placeholder="rgba(0, 0, 0, 0.5)"
            />
          </div>

          {layer.type === "image" && (
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Shadow Style
              </Label>
              <Select
                value={layer.shadow_mode || "silhouette"}
                onValueChange={(val) => onUpdate({ shadow_mode: val })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="silhouette">
                    Silhouette (Hugs transparent graphic)
                  </SelectItem>
                  <SelectItem value="box">
                    Bounding Box (Outer frame)
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function BackdropBlurControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const hasBlur = (layer.backdrop_blur || 0) > 0;
  return (
    <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/20">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium text-foreground">
            Backdrop Blur
          </Label>
          <div className="text-[11px] text-muted-foreground">
            Glassmorphism frosted background
          </div>
        </div>
        <Switch
          checked={hasBlur}
          onCheckedChange={(checked) => {
            if (checked) {
              onUpdate({
                backdrop_blur:
                  layer.backdrop_blur && layer.backdrop_blur > 0
                    ? layer.backdrop_blur
                    : 16,
                border_width: layer.border_width || 1,
                border_color: layer.border_color || "rgba(255, 255, 255, 0.2)",
              });
            } else {
              onUpdate({ backdrop_blur: 0 });
            }
          }}
        />
      </div>

      {hasBlur && (
        <div className="pt-2 border-t border-border/40 space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">
              Blur Intensity
            </Label>
            <span className="text-xs text-muted-foreground font-mono">
              {layer.backdrop_blur || 0}px
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={1}
              max={40}
              step={1}
              value={layer.backdrop_blur || 12}
              onChange={(e) =>
                onUpdate({ backdrop_blur: parseInt(e.target.value) || 1 })
              }
              className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
            />
            <NumberInput
              min={0}
              max={60}
              value={layer.backdrop_blur || 12}
              onChange={(val) => onUpdate({ backdrop_blur: val })}
              className="w-16 h-8 text-xs font-mono text-center"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function LayerBlurControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const hasBlur = (layer.blur || 0) > 0;
  return (
    <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/20">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium text-foreground">
            Layer Blur
          </Label>
          <div className="text-[11px] text-muted-foreground">
            Gaussian blur on this element
          </div>
        </div>
        <Switch
          checked={hasBlur}
          onCheckedChange={(checked) => {
            if (checked) {
              onUpdate({ blur: layer.blur && layer.blur > 0 ? layer.blur : 8 });
            } else {
              onUpdate({ blur: 0 });
            }
          }}
        />
      </div>

      {hasBlur && (
        <div className="pt-2 border-t border-border/40 space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Blur Radius</Label>
            <span className="text-xs text-muted-foreground font-mono">
              {layer.blur || 0}px
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={1}
              max={60}
              step={1}
              value={layer.blur || 8}
              onChange={(e) =>
                onUpdate({ blur: parseInt(e.target.value) || 1 })
              }
              className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
            />
            <NumberInput
              min={0}
              max={100}
              value={layer.blur || 8}
              onChange={(val) => onUpdate({ blur: val })}
              className="w-16 h-8 text-xs font-mono text-center"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function TextOutlineControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const hasOutline = (layer.stroke_width || 0) > 0;
  return (
    <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/20">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium text-foreground">
            Text Outline
          </Label>
          <div className="text-[11px] text-muted-foreground">
            Contour stroke around text letters
          </div>
        </div>
        <Switch
          checked={hasOutline}
          onCheckedChange={(checked) => {
            if (checked) {
              onUpdate({
                stroke_width:
                  layer.stroke_width && layer.stroke_width > 0
                    ? layer.stroke_width
                    : 2,
                stroke_color: layer.stroke_color || "#000000",
              });
            } else {
              onUpdate({ stroke_width: 0 });
            }
          }}
        />
      </div>

      {hasOutline && (
        <div className="pt-2 border-t border-border/40 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">
                Stroke Width
              </Label>
              <span className="text-xs text-muted-foreground font-mono">
                {layer.stroke_width || 0}px
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={12}
                step={1}
                value={layer.stroke_width || 2}
                onChange={(e) =>
                  onUpdate({ stroke_width: parseInt(e.target.value) || 1 })
                }
                className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
              />
              <NumberInput
                min={0}
                max={20}
                value={layer.stroke_width || 2}
                onChange={(val) => onUpdate({ stroke_width: val })}
                className="w-16 h-8 text-xs font-mono text-center"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              Outline Color
            </Label>
            <ColorInput
              value={layer.stroke_color || "#000000"}
              onChange={(stroke_color) => onUpdate({ stroke_color })}
              placeholder="#000000"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function FillSettings({
  layer,
  onUpdate,
  defaultColor,
  defaultGradStart,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
  defaultColor: string;
  defaultGradStart: string;
}) {
  const isGrad =
    layer.fill_type === "solid"
      ? false
      : Boolean(
          layer.fill_type === "gradient" ||
            layer.fill_type === "linear-gradient" ||
            (!layer.fill_type &&
              layer.gradient?.stops &&
              layer.gradient.stops.length > 0)
        );

  return (
    <>
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Fill Type</Label>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={isGrad ? "outline" : "secondary"}
            size="sm"
            onClick={() =>
              onUpdate({
                fill_type: "solid",
                color: layer.color || defaultColor,
              })
            }
          >
            Solid Color
          </Button>
          <Button
            type="button"
            variant={isGrad ? "secondary" : "outline"}
            size="sm"
            onClick={() => {
              const existingGrad =
                layer.gradient &&
                layer.gradient.stops &&
                layer.gradient.stops.length >= 2
                  ? layer.gradient
                  : {
                      angle: 90,
                      stops: [
                        {
                          offset: 0,
                          color: layer.color || defaultGradStart,
                        },
                        { offset: 100, color: "#eb459e" },
                      ],
                    };
              onUpdate({
                fill_type: "linear-gradient",
                gradient: existingGrad,
              });
            }}
          >
            Gradient
          </Button>
        </div>
      </div>

      {!isGrad ? (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Color</Label>
          <ColorInput
            value={layer.color || defaultColor}
            onChange={(color) =>
              onUpdate({
                color,
                fill_type: "solid",
              })
            }
            placeholder={defaultColor}
          />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Start Color</Label>
            <ColorInput
              value={layer.gradient?.stops?.[0]?.color || "#5865F2"}
              onChange={(color) => {
                const stops = [
                  ...(layer.gradient?.stops || [
                    { offset: 0, color: "#5865F2" },
                    { offset: 100, color: "#eb459e" },
                  ]),
                ];
                stops[0] = { offset: 0, color };
                onUpdate({
                  fill_type: "linear-gradient",
                  gradient: {
                    angle: layer.gradient?.angle ?? 90,
                    stops,
                  },
                });
              }}
              placeholder="#5865F2"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">End Color</Label>
            <ColorInput
              value={layer.gradient?.stops?.[1]?.color || "#eb459e"}
              onChange={(color) => {
                const stops = [
                  ...(layer.gradient?.stops || [
                    { offset: 0, color: "#5865F2" },
                    { offset: 100, color: "#eb459e" },
                  ]),
                ];
                stops[1] = { offset: 100, color };
                onUpdate({
                  fill_type: "linear-gradient",
                  gradient: {
                    angle: layer.gradient?.angle ?? 90,
                    stops,
                  },
                });
              }}
              placeholder="#eb459e"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Angle (°)</Label>
              <span className="text-xs text-muted-foreground font-mono">
                {layer.gradient?.angle ?? 90}°
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={layer.gradient?.angle ?? 90}
                onChange={(e) =>
                  onUpdate({
                    fill_type: "linear-gradient",
                    gradient: {
                      angle: parseFloat(e.target.value) || 0,
                      stops: layer.gradient?.stops || [
                        { offset: 0, color: "#5865F2" },
                        { offset: 100, color: "#eb459e" },
                      ],
                    },
                  })
                }
                className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
              />
              <Input
                type="number"
                min={0}
                max={360}
                value={layer.gradient?.angle ?? 90}
                onChange={(e) =>
                  onUpdate({
                    fill_type: "linear-gradient",
                    gradient: {
                      angle: parseFloat(e.target.value) || 0,
                      stops: layer.gradient?.stops || [
                        { offset: 0, color: "#5865F2" },
                        { offset: 100, color: "#eb459e" },
                      ],
                    },
                  })
                }
                className="w-16 h-8 text-xs font-mono text-center"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function TransformControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const canvasWidth = useImageEditorStore((s) => s.template.width);
  const canvasHeight = useImageEditorStore((s) => s.template.height);

  return (
    <div className="space-y-3">
      {layer.type !== "background" && (
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-foreground">
            Align to Canvas
          </Label>
          <div className="grid grid-cols-6 gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-0"
              title="Align Left"
              onClick={() => onUpdate({ x: 0 })}
            >
              <AlignStartVerticalIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-0"
              title="Align Center Horizontally"
              onClick={() =>
                onUpdate({ x: Math.round((canvasWidth - layer.width) / 2) })
              }
            >
              <AlignCenterVerticalIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-0"
              title="Align Right"
              onClick={() =>
                onUpdate({ x: Math.round(canvasWidth - layer.width) })
              }
            >
              <AlignEndVerticalIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-0"
              title="Align Top"
              onClick={() => onUpdate({ y: 0 })}
            >
              <AlignStartHorizontalIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-0"
              title="Align Center Vertically"
              onClick={() =>
                onUpdate({ y: Math.round((canvasHeight - layer.height) / 2) })
              }
            >
              <AlignCenterHorizontalIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-0"
              title="Align Bottom"
              onClick={() =>
                onUpdate({ y: Math.round(canvasHeight - layer.height) })
              }
            >
              <AlignEndHorizontalIcon className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() =>
                onUpdate({
                  x: Math.round((canvasWidth - layer.width) / 2),
                  y: Math.round((canvasHeight - layer.height) / 2),
                })
              }
            >
              Center
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => onUpdate({ x: 0, width: canvasWidth })}
            >
              Fit Width
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              onClick={() => onUpdate({ y: 0, height: canvasHeight })}
            >
              Fit Height
            </Button>
          </div>
        </div>
      )}

      {layer.type === "background" && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full gap-1.5"
          onClick={() =>
            onUpdate({
              x: 0,
              y: 0,
              width: canvasWidth,
              height: canvasHeight,
            })
          }
        >
          <MaximizeIcon className="h-3.5 w-3.5" />
          <span>Fit to Canvas</span>
        </Button>
      )}

      <Label className="text-xs font-medium text-foreground block">
        Transform &amp; Dimensions
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">X (px)</Label>
          <NumberInput
            value={layer.x}
            onChange={(val) => onUpdate({ x: val })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Y (px)</Label>
          <NumberInput
            value={layer.y}
            onChange={(val) => onUpdate({ y: val })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Width (px)</Label>
          <NumberInput
            min={1}
            max={8000}
            value={layer.width}
            onChange={(val) => onUpdate({ width: Math.max(1, val) })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Height (px)</Label>
          <NumberInput
            min={1}
            max={8000}
            value={layer.height}
            onChange={(val) => onUpdate({ height: Math.max(1, val) })}
          />
        </div>
        <div className="space-y-1.5 col-span-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">
              Rotation (°)
            </Label>
            <span className="text-xs text-muted-foreground font-mono">
              {layer.rotation || 0}°
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={-180}
              max={180}
              step={1}
              value={layer.rotation || 0}
              onChange={(e) =>
                onUpdate({ rotation: parseFloat(e.target.value) || 0 })
              }
              className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
            />
            <NumberInput
              min={-360}
              max={360}
              value={layer.rotation || 0}
              onChange={(val) => onUpdate({ rotation: val })}
              className="w-16 h-8 text-xs font-mono text-center"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
