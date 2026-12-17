import React from "react";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  EDITOR_FONT_OPTIONS,
  normalizeEditorFontKey,
  resolveEditorFontFamily,
} from "@/lib/image/editorFonts";
import { useImageEditorStore } from "@/lib/image/state";

export const FONT_OPTIONS = EDITOR_FONT_OPTIONS;

export function FontSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <Select value={normalizeEditorFontKey(value)} onValueChange={onChange}>
      <SelectTrigger>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {EDITOR_FONT_OPTIONS.map((f) => (
          <SelectItem key={f.value} value={f.value}>
            <span style={{ fontFamily: resolveEditorFontFamily(f.value) }}>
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
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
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
          onPointerDown={beginAction}
          onPointerUp={endAction}
          onPointerCancel={endAction}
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
