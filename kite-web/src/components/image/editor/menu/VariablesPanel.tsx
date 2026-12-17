import React, { useEffect, useMemo, useState } from "react";
import { BracesIcon, SlidersHorizontalIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  extractPlaceholdersFromLayers,
  useImageEditorStore,
} from "@/lib/image/state";
import { Layer } from "@/lib/types/image.gen";

function getNestedValue(obj: Record<string, unknown>, path: string): unknown {
  if (!obj) return "";
  if (obj[path] !== undefined) return obj[path];
  const parts = path.split(".");
  let cur: unknown = obj;
  for (const p of parts) {
    if (cur == null || typeof cur !== "object") return "";
    cur = (cur as Record<string, unknown>)[p];
  }
  return cur !== undefined && cur !== null ? cur : "";
}

function setNestedValue(
  obj: Record<string, unknown>,
  path: string,
  value: unknown
): Record<string, unknown> {
  const copy = JSON.parse(JSON.stringify(obj || {})) as Record<string, unknown>;
  const parts = path.split(".");
  if (parts.length === 1) {
    copy[path] = value;
    return copy;
  }
  let cur: Record<string, unknown> = copy;
  for (let i = 0; i < parts.length - 1; i++) {
    const existing = cur[parts[i]];
    if (typeof existing !== "object" || existing === null) {
      cur[parts[i]] = {};
    }
    cur = cur[parts[i]] as Record<string, unknown>;
  }
  cur[parts[parts.length - 1]] = value;
  return copy;
}

function deleteNestedValue(
  obj: Record<string, unknown>,
  path: string
): Record<string, unknown> {
  const copy = JSON.parse(JSON.stringify(obj || {})) as Record<string, unknown>;
  if (copy[path] !== undefined) {
    delete copy[path];
    return copy;
  }
  const parts = path.split(".");
  let cur: unknown = copy;
  for (let i = 0; i < parts.length - 1; i++) {
    if (cur == null || typeof cur !== "object") return copy;
    cur = (cur as Record<string, unknown>)[parts[i]];
  }
  if (cur && typeof cur === "object") {
    delete (cur as Record<string, unknown>)[parts[parts.length - 1]];
  }
  return copy;
}

export function VariablesPanel({
  layers,
  sampleData,
}: {
  layers: Layer[];
  sampleData: Record<string, unknown>;
}) {
  const setSampleData = useImageEditorStore((s) => s.setSampleData);

  const detectedMetaMap = useMemo(
    () => extractPlaceholdersFromLayers(layers),
    [layers]
  );

  const allVarKeys = useMemo(
    () => Array.from(detectedMetaMap.keys()),
    [detectedMetaMap]
  );

  const [viewMode, setViewMode] = useState<"fields" | "json">("fields");
  const [rawJson, setRawJson] = useState(() =>
    JSON.stringify(sampleData || {}, null, 2)
  );
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [isJsonFocused, setIsJsonFocused] = useState(false);

  useEffect(() => {
    if (isJsonFocused) return;
    try {
      setRawJson(JSON.stringify(sampleData || {}, null, 2));
      setJsonError(null);
    } catch {
      // Ignore unserializable transient state
    }
  }, [sampleData, isJsonFocused]);

  const handleRawJsonChange = (val: string) => {
    setRawJson(val);
    try {
      const parsed = JSON.parse(val);
      setJsonError(null);
      setSampleData(parsed);
    } catch (e: unknown) {
      setJsonError(e instanceof Error ? e.message : "Invalid JSON");
    }
  };

  const handleVarChange = (key: string, val: string) => {
    if (val === "") {
      setSampleData(deleteNestedValue(sampleData, key));
      return;
    }
    let parsedVal: unknown = val;
    const trimmed = val.trim();
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try {
        parsedVal = JSON.parse(trimmed);
      } catch {
        parsedVal = val;
      }
    } else if (
      trimmed !== "" &&
      !trimmed.startsWith("0x") &&
      !trimmed.startsWith("0X") &&
      !/^\d{16,}$/.test(trimmed) &&
      !isNaN(Number(trimmed)) &&
      Number.isFinite(Number(trimmed)) &&
      (!Number.isInteger(Number(trimmed)) ||
        Number.isSafeInteger(Number(trimmed)))
    ) {
      parsedVal = Number(trimmed);
    }
    setSampleData(setNestedValue(sampleData, key, parsedVal));
  };

  const handleRemoveVar = (key: string) => {
    setSampleData(deleteNestedValue(sampleData, key));
  };

  return (
    <div className="space-y-4 pt-3 border-t border-border/50">
      <div className="flex items-center justify-between">
        <div>
          <div className="text-sm font-medium text-foreground">
            Sample Preview Data
          </div>
          <div className="text-xs text-muted-foreground mt-0.5">
            Values for previewing variables on canvas.
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          onClick={() => setViewMode(viewMode === "fields" ? "json" : "fields")}
        >
          {viewMode === "fields" ? (
            <>
              <BracesIcon className="h-3.5 w-3.5" />
              <span>JSON</span>
            </>
          ) : (
            <>
              <SlidersHorizontalIcon className="h-3.5 w-3.5" />
              <span>Fields</span>
            </>
          )}
        </Button>
      </div>

      {viewMode === "json" ? (
        <div className="space-y-2">
          <Textarea
            value={rawJson}
            onFocus={() => setIsJsonFocused(true)}
            onBlur={() => setIsJsonFocused(false)}
            onChange={(e) => handleRawJsonChange(e.target.value)}
            rows={8}
            className="font-mono text-xs leading-relaxed"
            placeholder="{}"
          />
          {jsonError && (
            <div className="text-xs text-destructive font-mono">
              {jsonError}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {allVarKeys.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-muted/20 p-4 text-center space-y-1">
              <div className="text-xs text-muted-foreground">
                No dynamic inputs detected on this template.
              </div>
              <div className="text-[11px] text-muted-foreground">
                Add <code className="text-foreground">{"{{placeholder}}"}</code>{" "}
                to any layer field to preview it here and expose it in the
                Generate Image block.
              </div>
            </div>
          ) : (
            allVarKeys.map((key) => {
              const meta = detectedMetaMap.get(key);
              const val = getNestedValue(sampleData, key);
              const displayVal =
                typeof val === "object" && val !== null
                  ? JSON.stringify(val)
                  : String(val ?? "");
              const hasCustomVal = displayVal.trim() !== "";
              const placeholderHint = meta?.isImage
                ? "Default placeholder image"
                : Array.isArray(meta?.fallbackValue)
                ? `Default (${meta.fallbackValue.length} items)`
                : String(meta?.fallbackValue ?? key);

              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs text-muted-foreground font-mono">
                      {`{{${key}}}`}
                    </Label>
                    {hasCustomVal && (
                      <button
                        type="button"
                        className="text-muted-foreground hover:text-destructive text-xs"
                        onClick={() => handleRemoveVar(key)}
                        title="Reset to default"
                      >
                        <XIcon className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <Input
                    value={hasCustomVal ? displayVal : ""}
                    onChange={(e) => handleVarChange(key, e.target.value)}
                    placeholder={placeholderHint}
                  />
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
