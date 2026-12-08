import React from "react";
import env from "@/lib/env/client";
import { LayersIcon, MaximizeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useImageEditorStore } from "@/lib/image/state";
import { Layer } from "@/lib/types/image.gen";
import {
  BorderControls,
  CornerRadiusControl,
  FillSettings,
  TransformControls,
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

  return (
    <div
      className="w-full h-full pointer-events-none"
      style={{
        background,
        borderRadius: `${effectiveRadius}px`,
        borderWidth: `${layer.border_width || 0}px`,
        borderColor: resolveColor(layer.border_color, "transparent"),
        borderStyle: layer.border_width ? "solid" : "none",
      }}
    />
  );
}

function BackgroundSettings({ layer, onUpdate }: LayerInspectorProps) {
  const canvasWidth = useImageEditorStore((s) => s.template.width);
  const canvasHeight = useImageEditorStore((s) => s.template.height);
  const canvasBorderRadius = useImageEditorStore(
    (s) =>
      s.template.data?.border_radius ??
      s.template.data?.layers?.find((l: Layer) => l.type === "background")
        ?.border_radius ??
      0
  );
  const setCanvasBorderRadius = useImageEditorStore(
    (s) => s.setCanvasBorderRadius
  );

  const needsFit =
    layer.x !== 0 ||
    layer.y !== 0 ||
    layer.width !== canvasWidth ||
    layer.height !== canvasHeight;

  return (
    <div className="space-y-4 pt-3 border-t border-border/50">
      {needsFit && (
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

      <FillSettings
        layer={layer}
        onUpdate={onUpdate}
        defaultColor="#1e1f22"
        defaultGradStart="#1e1f22"
      />

      <CornerRadiusControl
        value={canvasBorderRadius}
        onChange={(radius) => setCanvasBorderRadius(radius)}
        max={120}
      />

      <BorderControls layer={layer} onUpdate={onUpdate} />
    </div>
  );
}

function BackgroundAdvancedSettings({ layer, onUpdate }: LayerInspectorProps) {
  return <TransformControls layer={layer} onUpdate={onUpdate} />;
}

export const backgroundLayerDefinition: LayerDefinition = {
  type: "background",
  meta: {
    title: "Background Layer",
    description:
      "Full-card background layer supporting solid colors and gradients.",
    docsPage: `${env.NEXT_PUBLIC_DOCS_LINK}/image-generation/layers/background-layer`,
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
      section: "Elements",
      title: "Background",
      description: "Full-canvas solid or gradient backdrop.",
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
