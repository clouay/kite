import React from "react";
import { LayersIcon, MaximizeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useImageEditorStore } from "@/lib/image/state";
import { Layer } from "@/lib/types/image.gen";
import {
  BackdropBlurControls,
  BorderControls,
  CornerRadiusControl,
  FillSettings,
  LayerBlurControls,
  ShadowControls,
  buildFillBackgroundStyle,
} from "./sharedControls";
import {
  LayerDefinition,
  LayerInspectorProps,
  LayerRenderProps,
} from "./types";

function BackgroundCanvas({
  layer,
  canvasRadius,
  resolveColor,
}: LayerRenderProps) {
  const effectiveRadius =
    canvasRadius > 0
      ? Math.max(layer.border_radius || 0, canvasRadius)
      : layer.border_radius || 0;
  const { background } = buildFillBackgroundStyle(layer, resolveColor);
  const isGlass = Boolean(layer.backdrop_blur && layer.backdrop_blur > 0);

  return (
    <div
      className="w-full h-full pointer-events-none"
      style={{
        background,
        borderRadius: `${effectiveRadius}px`,
        borderWidth: `${layer.border_width || (isGlass ? 1 : 0)}px`,
        borderColor: resolveColor(
          layer.border_color,
          isGlass ? "rgba(255, 255, 255, 0.2)" : "transparent"
        ),
        borderStyle: layer.border_width || isGlass ? "solid" : "none",
        boxShadow: layer.shadow_color
          ? `0 0 ${layer.shadow_blur || 10}px ${layer.shadow_color}`
          : isGlass
          ? "0 8px 32px 0 rgba(0, 0, 0, 0.3)"
          : undefined,
        backdropFilter: layer.backdrop_blur
          ? `blur(${layer.backdrop_blur}px)`
          : undefined,
        WebkitBackdropFilter: layer.backdrop_blur
          ? `blur(${layer.backdrop_blur}px)`
          : undefined,
        filter: layer.blur ? `blur(${layer.blur}px)` : undefined,
      }}
    />
  );
}

function BackgroundSettings({ layer, onUpdate }: LayerInspectorProps) {
  const canvasWidth = useImageEditorStore((s) => s.template.width);
  const canvasHeight = useImageEditorStore((s) => s.template.height);

  return (
    <div className="space-y-4 pt-3 border-t border-border/50">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium text-foreground">Background</div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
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
      </div>

      <FillSettings
        layer={layer}
        onUpdate={onUpdate}
        defaultColor="#1e1f22"
        defaultGradStart="#1e1f22"
      />

      <CornerRadiusControl
        value={layer.border_radius || 0}
        onChange={(border_radius) => onUpdate({ border_radius })}
        max={120}
      />
    </div>
  );
}

function BackgroundAdvancedSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="space-y-3">
      <BorderControls layer={layer} onUpdate={onUpdate} />
      <BackdropBlurControls layer={layer} onUpdate={onUpdate} />
      <LayerBlurControls layer={layer} onUpdate={onUpdate} />
      <ShadowControls layer={layer} onUpdate={onUpdate} />
    </div>
  );
}

export const backgroundLayerDefinition: LayerDefinition = {
  type: "background",
  meta: {
    title: "Background Layer",
    description:
      "Full-card background layer supporting solid colors and gradients.",
    docsPage: "https://docs.kitebot.io/image-generation/layers#background",
  },
  defaultFieldName: "items",
  getVisual: () => ({ icon: LayersIcon, color: "#64748b" }),
  getSubtitle: (layer: Layer) =>
    layer.fill_type === "linear-gradient"
      ? "Gradient fill"
      : layer.color || "Canvas fill",
  presets: [
    {
      id: "background",
      section: "Core Elements",
      title: "Background",
      description: "Full-canvas background fill.",
      icon: LayersIcon,
      color: "#64748b",
      create: ({ canvasWidth, canvasHeight }) => ({
        name: "Background",
        type: "background",
        x: 0,
        y: 0,
        width: canvasWidth,
        height: canvasHeight,
        color: "#1e1f22",
        border_radius: 0,
      }),
    },
  ],
  CanvasComponent: BackgroundCanvas,
  SettingsComponent: BackgroundSettings,
  AdvancedSettingsComponent: BackgroundAdvancedSettings,
};
