import React from "react";
import { PenToolIcon } from "lucide-react";
import env from "@/lib/env/client";
import { Layer } from "@/lib/types/image.gen";
import { useImageEditorStore } from "@/lib/image/state";
import {
  DRAW_BRUSH_PRESETS,
  computeStrokeOutline,
  getBrushPreset,
  normalizeBrushType,
  renderDrawStrokeSvg,
} from "@/lib/image/drawBrushes";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ColorInput } from "../ColorPicker";
import { ShadowControls } from "./sharedControls";
import {
  LayerDefinition,
  LayerInspectorProps,
  LayerRenderProps,
} from "./types";

export function DrawCanvas({ layer, resolveColor }: LayerRenderProps) {
  const w = Math.max(1, layer.width || 1);
  const h = Math.max(1, layer.height || 1);
  const strokes = layer.strokes || [];
  const smooth = layer.smooth !== false;
  const lineCap = (layer.line_cap || "round") as "round" | "butt" | "square";

  const shadowColor = layer.shadow_color
    ? resolveColor(layer.shadow_color, "rgba(0,0,0,0.5)")
    : undefined;

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="w-full h-full overflow-visible block"
      style={{
        filter:
          (layer.shadow_blur || 0) > 0 || shadowColor
            ? `drop-shadow(0px 2px ${Math.max(
                1,
                Math.round((layer.shadow_blur || 6) / 2)
              )}px ${shadowColor || "rgba(0,0,0,0.5)"})`
            : undefined,
      }}
    >
      {strokes.map((stroke, idx) =>
        renderDrawStrokeSvg({
          key: idx,
          points: (stroke.points || []).map((p) => ({
            x: p.x * w,
            y: p.y * h,
            ...(p.p !== undefined ? { p: p.p } : {}),
          })),
          outline:
            stroke.outline && stroke.outline.length >= 3
              ? stroke.outline.map((p) => ({
                  x: p.x * w,
                  y: p.y * h,
                }))
              : undefined,
          color: resolveColor(stroke.color || layer.color, "#ffffff"),
          strokeWidth: Math.min(
            40,
            Math.max(1, stroke.stroke_width || layer.stroke_width || 4)
          ),
          dashStyle: stroke.dash_style || layer.dash_style,
          brushType: stroke.brush_type || layer.brush_type,
          opacity: stroke.opacity,
          smooth,
          lineCapOverride: layer.line_cap ? lineCap : undefined,
        })
      )}
    </svg>
  );
}

export function DrawSettings({ layer, onUpdate }: LayerInspectorProps) {
  const startDrawMode = useImageEditorStore((s) => s.startDrawMode);
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const strokes = layer.strokes || [];
  const activeBrush = normalizeBrushType(layer.brush_type);
  const thickness = Math.min(40, Math.max(1, layer.stroke_width || 4));

  const updateAllStrokeProps = (
    patch: Partial<{
      color: string;
      stroke_width: number;
      dash_style: string;
      brush_type: string;
    }>
  ) => {
    const w = Math.max(1, layer.width || 1);
    const h = Math.max(1, layer.height || 1);
    const shouldRecomputeOutline =
      patch.brush_type !== undefined || patch.stroke_width !== undefined;

    const nextStrokes = strokes.map((s) => {
      const merged = { ...s, ...patch };
      if (!shouldRecomputeOutline) return merged;
      const nextBrush = normalizeBrushType(
        merged.brush_type || layer.brush_type
      );
      const nextSw = Math.min(
        40,
        Math.max(1, merged.stroke_width || layer.stroke_width || 4)
      );
      const pxPts = (merged.points || []).map((p) => ({
        x: p.x * w,
        y: p.y * h,
        ...(p.p !== undefined ? { p: p.p } : {}),
      }));
      const outlinePx = computeStrokeOutline(pxPts, nextBrush, nextSw);
      return {
        ...merged,
        outline:
          outlinePx.length >= 3
            ? outlinePx.map((p) => ({
                x: Number((p.x / w).toFixed(4)),
                y: Number((p.y / h).toFixed(4)),
              }))
            : undefined,
      };
    });
    onUpdate({
      ...patch,
      strokes: nextStrokes,
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="w-full"
          onClick={() =>
            startDrawMode({
              targetLayerId: layer.id,
              tool: "draw",
              brushType: activeBrush,
              color: layer.color || "#ffffff",
              strokeWidth: Math.min(40, thickness),
              opacity: getBrushPreset(activeBrush).defaultOpacity,
              dashStyle: (layer.dash_style as any) || "solid",
              smooth: layer.smooth !== false,
            })
          }
        >
          Open Draw tools
        </Button>
        <div className="text-[11px] text-muted-foreground">
          {strokes.length} {strokes.length === 1 ? "stroke" : "strokes"} in this
          drawing
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs text-muted-foreground">Brush Type</Label>
          {strokes.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
              onClick={() => updateAllStrokeProps({ brush_type: activeBrush })}
            >
              Apply to all
            </Button>
          )}
        </div>
        <Select
          value={activeBrush}
          onValueChange={(brush_type) => onUpdate({ brush_type })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {DRAW_BRUSH_PRESETS.map((b) => (
              <SelectItem key={b.id} value={b.id}>
                {b.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs text-muted-foreground">Color</Label>
          {strokes.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
              onClick={() =>
                updateAllStrokeProps({ color: layer.color || "#ffffff" })
              }
            >
              Apply to all
            </Button>
          )}
        </div>
        <ColorInput
          value={layer.color || "#ffffff"}
          onChange={(color) => onUpdate({ color })}
          placeholder="#ffffff"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs text-muted-foreground">Thickness</Label>
          <div className="flex items-center gap-2">
            {strokes.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
                onClick={() =>
                  updateAllStrokeProps({ stroke_width: thickness })
                }
              >
                Apply to all
              </Button>
            )}
            <span className="text-xs text-muted-foreground font-mono">
              {thickness}px
            </span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={1}
            max={40}
            step={1}
            value={thickness}
            onPointerDown={beginAction}
            onPointerUp={endAction}
            onPointerCancel={endAction}
            onChange={(e) =>
              onUpdate({
                stroke_width: parseInt(e.target.value, 10) || 1,
              })
            }
            className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
          />
          <NumberInput
            min={1}
            max={40}
            value={thickness}
            onChange={(val) => onUpdate({ stroke_width: val })}
            className="w-16 h-8 text-xs font-mono text-center"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <Label className="text-xs text-muted-foreground">Stroke Style</Label>
          {strokes.length > 0 && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-[11px] text-muted-foreground hover:text-foreground"
              onClick={() =>
                updateAllStrokeProps({
                  dash_style: layer.dash_style || "solid",
                })
              }
            >
              Apply to all
            </Button>
          )}
        </div>
        <Select
          value={layer.dash_style || "solid"}
          onValueChange={(dash_style) => onUpdate({ dash_style })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="solid">Solid</SelectItem>
            <SelectItem value="dashed">Dashed</SelectItem>
            <SelectItem value="dotted">Dotted</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-muted/20">
        <div>
          <Label className="text-xs font-medium text-foreground">
            Smooth Strokes
          </Label>
          <div className="text-[11px] text-muted-foreground">
            Curve smoothing between freehand points
          </div>
        </div>
        <Switch
          checked={layer.smooth !== false}
          onCheckedChange={(smooth) => onUpdate({ smooth })}
        />
      </div>
    </div>
  );
}

export function DrawAdvancedSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Line Cap</Label>
        <Select
          value={layer.line_cap || "round"}
          onValueChange={(line_cap) => onUpdate({ line_cap })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="round">Round</SelectItem>
            <SelectItem value="butt">Flat</SelectItem>
            <SelectItem value="square">Square</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <ShadowControls layer={layer} onUpdate={onUpdate} />
    </div>
  );
}

export const drawLayerDefinition: LayerDefinition = {
  type: "draw",
  meta: {
    title: "Draw Layer",
    description:
      "Multi-stroke freehand and straight sketch created directly on canvas.",
    docsPage: `${env.NEXT_PUBLIC_DOCS_LINK}/reference/image-templates#draw`,
  },
  defaultFieldName: "draw_color",
  getVisual: () => ({ icon: PenToolIcon, color: "#f97316" }),
  getSubtitle: (layer: Layer) => {
    const count = layer.strokes?.length || 0;
    return `${count} ${count === 1 ? "stroke" : "strokes"}`;
  },
  presets: [
    {
      id: "draw",
      section: "Elements",
      title: "Draw",
      description: "Draw freehand or straight lines directly on the canvas.",
      icon: PenToolIcon,
      color: "#f97316",
      create: ({ x, y }) => ({
        name: "Drawing",
        type: "draw",
        color: "#ffffff",
        stroke_width: 4,
        line_cap: "round",
        dash_style: "solid",
        smooth: true,
        freeform: true,
        x,
        y,
        width: 180,
        height: 80,
        strokes: [
          {
            points: [
              { x: 0.1, y: 0.7 },
              { x: 0.35, y: 0.25 },
              { x: 0.65, y: 0.75 },
              { x: 0.9, y: 0.3 },
            ],
            color: "#ffffff",
            stroke_width: 4,
            dash_style: "solid",
          },
        ],
      }),
    },
  ],
  CanvasComponent: DrawCanvas,
  SettingsComponent: DrawSettings,
  AdvancedSettingsComponent: DrawAdvancedSettings,
};
