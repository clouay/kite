import React from "react";
import { TagIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  interpolateTemplate,
  resolveLayerValueClient,
} from "@/lib/image/interpolate";
import { Layer } from "@/lib/types/image.gen";
import { ColorInput } from "../ColorPicker";
import {
  BorderControls,
  CornerRadiusControl,
  ShadowControls,
  VariableFieldInput,
} from "./sharedControls";
import {
  LayerDefinition,
  LayerInspectorProps,
  LayerRenderProps,
} from "./types";

function BadgeCanvas({ layer, sampleData, resolveColor }: LayerRenderProps) {
  const lblRaw = resolveLayerValueClient(
    layer,
    "label",
    layer.label || "",
    sampleData
  );
  return (
    <div
      className="w-full h-full flex items-center justify-center font-medium leading-none pointer-events-none"
      style={{
        backgroundColor: resolveColor(layer.color, "#5865F2"),
        color: resolveColor(layer.text_color, "#ffffff"),
        fontSize: `${layer.font_size || 12}px`,
        fontFamily: layer.font_family || "inherit",
        fontWeight: layer.font_weight || "bold",
        borderRadius: `${layer.border_radius || 9999}px`,
        borderWidth: `${layer.border_width || 0}px`,
        borderColor: resolveColor(layer.border_color, "transparent"),
        borderStyle: layer.border_width ? "solid" : "none",
        boxShadow: layer.shadow_color
          ? `0 0 ${layer.shadow_blur || 10}px ${layer.shadow_color}`
          : undefined,
      }}
    >
      {interpolateTemplate(lblRaw, sampleData)}
    </div>
  );
}

function BadgeSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="space-y-4 pt-3 border-t border-border/50">
      <div className="space-y-1.5">
        <Label className="text-sm font-medium text-foreground">Label</Label>
        <VariableFieldInput
          value={layer.label || ""}
          onChange={(label) => onUpdate({ label })}
          defaultVarName="badge"
          defaultSampleValue="VIP"
          placeholder="VIP or {{rank}}"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Badge Color</Label>
          <ColorInput
            value={layer.color || "#5865F2"}
            onChange={(color) => onUpdate({ color })}
            placeholder="#5865F2"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Text Color</Label>
          <ColorInput
            value={layer.text_color || "#ffffff"}
            onChange={(text_color) => onUpdate({ text_color })}
            placeholder="#ffffff"
          />
        </div>
      </div>

      <CornerRadiusControl
        value={layer.border_radius || 6}
        onChange={(border_radius) => onUpdate({ border_radius })}
        max={40}
      />
    </div>
  );
}

function BadgeAdvancedSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="space-y-3">
      <BorderControls layer={layer} onUpdate={onUpdate} />
      <ShadowControls layer={layer} onUpdate={onUpdate} />
    </div>
  );
}

export const badgeLayerDefinition: LayerDefinition = {
  type: "badge",
  meta: {
    title: "Badge Layer",
    description:
      "Compact pill or badge container for ranks, status labels, or counters.",
    docsPage: "https://docs.kitebot.io/image-generation/layers#badge",
  },
  defaultFieldName: "label",
  getVisual: () => ({ icon: TagIcon, color: "#ec4899" }),
  getSubtitle: (layer: Layer) => layer.label || "Badge",
  presets: [
    {
      id: "badge",
      section: "Components & Dynamic",
      title: "Badge",
      description: "Rounded pill tag for roles or rank.",
      icon: TagIcon,
      color: "#ec4899",
      create: ({ x, y }) => ({
        name: "Badge",
        type: "badge",
        x,
        y,
        width: 100,
        height: 32,
        label: "VIP",
        color: "#5865F2",
        text_color: "#ffffff",
        font_size: 13,
        border_radius: 16,
      }),
    },
  ],
  CanvasComponent: BadgeCanvas,
  SettingsComponent: BadgeSettings,
  AdvancedSettingsComponent: BadgeAdvancedSettings,
};
