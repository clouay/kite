import React from "react";
import env from "@/lib/env/client";
import { ActivityIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { Switch } from "@/components/ui/switch";
import {
  interpolateTemplate,
  resolveLayerValueClient,
} from "@/lib/image/interpolate";
import { resolveEditorFontFamily } from "@/lib/image/editorFonts";
import { Layer } from "@/lib/types/image.gen";
import { ColorInput } from "../ColorPicker";
import {
  CornerRadiusControl,
  FontSelect,
  VariableFieldInput,
} from "./sharedControls";
import {
  LayerDefinition,
  LayerInspectorProps,
  LayerRenderProps,
} from "./types";

function ProgressBarCanvas({
  layer,
  sampleData,
  resolveColor,
}: LayerRenderProps) {
  const valRaw = resolveLayerValueClient(
    layer,
    "value",
    layer.value || "0",
    sampleData
  );
  const maxRaw = resolveLayerValueClient(
    layer,
    "max_value",
    layer.max_value || "100",
    sampleData
  );
  const rawVal = parseFloat(interpolateTemplate(valRaw, sampleData)) || 0;
  const rawMax = parseFloat(interpolateTemplate(maxRaw, sampleData)) || 100;
  const pct = Math.min(100, Math.max(0, (rawVal / rawMax) * 100));

  if (layer.progress_style === "ring" || layer.progress_style === "circle") {
    const size = Math.min(layer.width, layer.height);
    const strokeWidth = Math.max(6, Math.round(size * 0.12));
    const r = (size - strokeWidth) / 2;
    const c = 2 * Math.PI * r;
    const offset = c - (pct / 100) * c;

    return (
      <div className="w-full h-full relative flex items-center justify-center pointer-events-none">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={resolveColor(
              layer.background_color,
              "rgba(255, 255, 255, 0.15)"
            )}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={resolveColor(layer.fill_color, "#5865F2")}
            strokeWidth={strokeWidth}
            strokeDasharray={c}
            strokeDashoffset={offset}
            strokeLinecap="round"
          />
        </svg>
        {layer.show_text && (
          <span
            className="absolute inset-0 flex items-center justify-center"
            style={{
              color: resolveColor(layer.text_color, "#ffffff"),
              fontFamily: resolveEditorFontFamily(layer.font_family),
              fontSize: `${layer.font_size || 14}px`,
              fontWeight: layer.font_weight || "bold",
            }}
          >
            {Math.round(pct)}%
          </span>
        )}
      </div>
    );
  }

  if (layer.progress_style === "segmented") {
    const segments = 10;
    const activeSegments = Math.round((pct / 100) * segments);
    return (
      <div className="w-full h-full flex items-center gap-1.5 pointer-events-none relative">
        {Array.from({ length: segments }).map((_, idx) => (
          <div
            key={idx}
            className="flex-1 h-full transition-colors"
            style={{
              borderRadius: `${Math.min(4, layer.border_radius ?? 0)}px`,
              backgroundColor:
                idx < activeSegments
                  ? resolveColor(layer.fill_color, "#5865F2")
                  : resolveColor(
                      layer.background_color,
                      "rgba(255, 255, 255, 0.15)"
                    ),
            }}
          />
        ))}
        {layer.show_text && (
          <span
            className="absolute inset-0 flex items-center justify-center z-10"
            style={{
              color: resolveColor(layer.text_color, "#ffffff"),
              fontFamily: resolveEditorFontFamily(layer.font_family),
              fontSize: `${layer.font_size || 12}px`,
              fontWeight: layer.font_weight || "bold",
            }}
          >
            {Math.round(pct)}%
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className="w-full h-full relative overflow-hidden pointer-events-none flex items-center justify-center"
      style={{
        backgroundColor: resolveColor(
          layer.background_color,
          "rgba(255, 255, 255, 0.15)"
        ),
        borderRadius: `${layer.border_radius || 0}px`,
      }}
    >
      <div
        className="h-full absolute left-0 top-0 transition-all"
        style={{
          width: `${pct}%`,
          background:
            layer.fill_type !== "solid" &&
            layer.fill_gradient &&
            layer.fill_gradient.stops &&
            layer.fill_gradient.stops.length >= 2 &&
            (layer.fill_type === "gradient" ||
              layer.fill_type === "linear-gradient" ||
              !layer.fill_type)
              ? `linear-gradient(${
                  layer.fill_gradient.angle ?? 90
                }deg, ${layer.fill_gradient.stops
                  .map(
                    (s) =>
                      `${resolveColor(s.color)} ${
                        s.offset > 1 ? s.offset : s.offset * 100
                      }%`
                  )
                  .join(", ")})`
              : resolveColor(layer.fill_color, "#5865F2"),
          borderRadius: `${layer.border_radius || 0}px`,
        }}
      />
      {layer.show_text && (
        <span
          className="relative z-10"
          style={{
            color: resolveColor(layer.text_color, "#ffffff"),
            fontFamily: layer.font_family || "inherit",
            fontSize: `${layer.font_size || 12}px`,
            fontWeight: layer.font_weight || "bold",
          }}
        >
          {Math.round(pct)}%
        </span>
      )}
    </div>
  );
}

function ProgressBarSettings({ layer, onUpdate }: LayerInspectorProps) {
  const style =
    layer.progress_style === "ring" || layer.progress_style === "circle"
      ? "ring"
      : layer.progress_style === "segmented"
      ? "segmented"
      : "bar";
  const isBar = style === "bar";
  const isRing = style === "ring";

  const isBarGrad =
    isBar &&
    (layer.fill_type === "gradient" ||
      layer.fill_type === "linear-gradient" ||
      (!layer.fill_type &&
        layer.fill_gradient?.stops &&
        layer.fill_gradient.stops.length > 0 &&
        layer.fill_type !== "solid"));

  return (
    <div className="space-y-4 pt-3 border-t border-border/50">
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Style</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { value: "bar", label: "Bar" },
            { value: "ring", label: "Ring" },
            { value: "segmented", label: "Segmented" },
          ].map((opt) => (
            <Button
              key={opt.value}
              type="button"
              variant={style === opt.value ? "secondary" : "outline"}
              size="sm"
              className="h-8 text-xs"
              onClick={() => {
                if (opt.value === "ring") {
                  const size = Math.max(layer.width, layer.height, 96);
                  onUpdate({
                    progress_style: "ring",
                    width: size,
                    height: size,
                  });
                } else {
                  onUpdate({ progress_style: opt.value });
                }
              }}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Value</Label>
          <VariableFieldInput
            value={layer.value || "0"}
            onChange={(value) => onUpdate({ value })}
            defaultVarName="xp"
            defaultSampleValue={65}
            placeholder="65 or {{xp}}"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Max Value</Label>
          <VariableFieldInput
            value={layer.max_value || "100"}
            onChange={(max_value) => onUpdate({ max_value })}
            defaultVarName="max_xp"
            defaultSampleValue={100}
            placeholder="100 or {{max_xp}}"
          />
        </div>
      </div>

      {isBar && (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Fill Type</Label>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="button"
              variant={isBarGrad ? "outline" : "secondary"}
              size="sm"
              onClick={() =>
                onUpdate({
                  fill_type: "solid",
                  fill_color: layer.fill_color || "#5865F2",
                })
              }
            >
              Solid Color
            </Button>
            <Button
              type="button"
              variant={isBarGrad ? "secondary" : "outline"}
              size="sm"
              onClick={() => {
                const existingGrad =
                  layer.fill_gradient &&
                  layer.fill_gradient.stops &&
                  layer.fill_gradient.stops.length >= 2
                    ? layer.fill_gradient
                    : {
                        angle: 90,
                        stops: [
                          {
                            offset: 0,
                            color: layer.fill_color || "#5865F2",
                          },
                          { offset: 100, color: "#eb459e" },
                        ],
                      };
                onUpdate({
                  fill_type: "linear-gradient",
                  fill_gradient: existingGrad,
                });
              }}
            >
              Gradient
            </Button>
          </div>
        </div>
      )}

      {!isBarGrad ? (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Fill Color</Label>
          <ColorInput
            value={layer.fill_color || "#5865F2"}
            onChange={(fill_color) =>
              onUpdate({
                fill_color,
                fill_type: "solid",
              })
            }
            placeholder="#5865F2"
          />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Start Color</Label>
            <ColorInput
              value={layer.fill_gradient?.stops?.[0]?.color || "#5865F2"}
              onChange={(color) => {
                const stops = [
                  ...(layer.fill_gradient?.stops || [
                    { offset: 0, color: "#5865F2" },
                    { offset: 100, color: "#eb459e" },
                  ]),
                ];
                stops[0] = { offset: 0, color };
                onUpdate({
                  fill_type: "linear-gradient",
                  fill_gradient: {
                    angle: layer.fill_gradient?.angle ?? 90,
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
              value={layer.fill_gradient?.stops?.[1]?.color || "#eb459e"}
              onChange={(color) => {
                const stops = [
                  ...(layer.fill_gradient?.stops || [
                    { offset: 0, color: "#5865F2" },
                    { offset: 100, color: "#eb459e" },
                  ]),
                ];
                stops[1] = { offset: 100, color };
                onUpdate({
                  fill_type: "linear-gradient",
                  fill_gradient: {
                    angle: layer.fill_gradient?.angle ?? 90,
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
                {layer.fill_gradient?.angle ?? 90}°
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={layer.fill_gradient?.angle ?? 90}
                onChange={(e) =>
                  onUpdate({
                    fill_type: "linear-gradient",
                    fill_gradient: {
                      angle: parseFloat(e.target.value) || 0,
                      stops: layer.fill_gradient?.stops || [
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
                value={layer.fill_gradient?.angle ?? 90}
                onChange={(e) =>
                  onUpdate({
                    fill_type: "linear-gradient",
                    fill_gradient: {
                      angle: parseFloat(e.target.value) || 0,
                      stops: layer.fill_gradient?.stops || [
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

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">
          Track (Background) Color
        </Label>
        <ColorInput
          value={layer.background_color || "rgba(255, 255, 255, 0.15)"}
          onChange={(background_color) => onUpdate({ background_color })}
          placeholder="rgba(255, 255, 255, 0.15)"
        />
      </div>

      {!isRing && (
        <CornerRadiusControl
          value={layer.border_radius || 0}
          onChange={(border_radius) => onUpdate({ border_radius })}
          max={40}
        />
      )}

      <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/20">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-xs font-medium text-foreground">
              Show Percentage Text
            </Label>
            <div className="text-[11px] text-muted-foreground">
              Displays percentage label inside indicator
            </div>
          </div>
          <Switch
            checked={!!layer.show_text}
            onCheckedChange={(checked) => onUpdate({ show_text: checked })}
          />
        </div>

        {layer.show_text && (
          <div className="pt-2 border-t border-border/40 space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Text Color
              </Label>
              <ColorInput
                value={layer.text_color || "#ffffff"}
                onChange={(text_color) => onUpdate({ text_color })}
                placeholder="#ffffff"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Font</Label>
                <FontSelect
                  value={layer.font_family || "inherit"}
                  onChange={(font_family) => onUpdate({ font_family })}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Size (px)
                </Label>
                <NumberInput
                  min={8}
                  max={96}
                  value={layer.font_size || (isRing ? 14 : 12)}
                  onChange={(font_size) => onUpdate({ font_size })}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export const progressBarLayerDefinition: LayerDefinition = {
  type: "progress_bar",
  meta: {
    title: "Progress Bar Layer",
    description:
      "Visual indicator supporting linear bars, circular rings, and step segments.",
    docsPage: `${env.NEXT_PUBLIC_DOCS_LINK}/reference/image-templates#progress-bar`,
  },
  defaultFieldName: "value",
  getVisual: () => ({ icon: ActivityIcon, color: "#f59e0b" }),
  getSubtitle: (layer: Layer) =>
    `${layer.value ?? 0} / ${layer.max_value ?? 100}`,
  presets: [
    {
      id: "progress_bar",
      section: "Dynamic Components",
      title: "Progress Bar",
      description: "Linear bar, circular ring, or step gauge.",
      icon: ActivityIcon,
      color: "#f59e0b",
      create: ({ x, y }) => ({
        name: "Progress Bar",
        type: "progress_bar",
        progress_style: "bar",
        x,
        y,
        width: 340,
        height: 24,
        value: "65",
        max_value: "100",
        fill_color: "#5865F2",
        background_color: "rgba(255, 255, 255, 0.15)",
        border_radius: 12,
      }),
    },
  ],
  CanvasComponent: ProgressBarCanvas,
  SettingsComponent: ProgressBarSettings,
};
