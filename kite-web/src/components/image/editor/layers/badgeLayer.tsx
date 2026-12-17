import React from "react";
import env from "@/lib/env/client";
import { TagIcon } from "lucide-react";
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
  interpolateTemplate,
  resolveLayerValueClient,
} from "@/lib/image/interpolate";
import { resolveEditorFontFamily } from "@/lib/image/editorFonts";
import { Layer } from "@/lib/types/image.gen";
import { Button } from "@/components/ui/button";
import { ColorInput } from "../ColorPicker";
import {
  BorderControls,
  CornerRadiusControl,
  FontSelect,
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
        fontFamily: resolveEditorFontFamily(layer.font_family),
        fontWeight: layer.font_weight || "bold",
        borderRadius: `${layer.border_radius ?? 0}px`,
        borderWidth: `${layer.border_width || 0}px`,
        borderColor: resolveColor(layer.border_color, "transparent"),
        borderStyle: layer.border_width ? "solid" : "none",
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
          <Label className="text-xs text-muted-foreground">Font</Label>
          <FontSelect
            value={layer.font_family || "inherit"}
            onChange={(font_family) => onUpdate({ font_family })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">
            Font Size (px)
          </Label>
          <NumberInput
            min={8}
            max={96}
            value={layer.font_size || 12}
            onChange={(font_size) => onUpdate({ font_size })}
          />
        </div>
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

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">Pill shape</Label>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-6 px-2 text-xs"
            onClick={() =>
              onUpdate({ border_radius: Math.round(layer.height / 2) })
            }
          >
            Make pill
          </Button>
        </div>
        <CornerRadiusControl
          value={layer.border_radius ?? 0}
          onChange={(border_radius) => onUpdate({ border_radius })}
          max={40}
        />
      </div>

      <BorderControls layer={layer} onUpdate={onUpdate} />
    </div>
  );
}

function BadgeAdvancedSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">Font Weight</Label>
      <Select
        value={layer.font_weight || "bold"}
        onValueChange={(font_weight) => onUpdate({ font_weight })}
      >
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="normal">Regular</SelectItem>
          <SelectItem value="500">Medium</SelectItem>
          <SelectItem value="600">Semibold</SelectItem>
          <SelectItem value="bold">Bold</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
}

export const badgeLayerDefinition: LayerDefinition = {
  type: "badge",
  meta: {
    title: "Badge Layer",
    description:
      "Compact pill or badge container for ranks, status labels, or counters.",
    docsPage: `${env.NEXT_PUBLIC_DOCS_LINK}/reference/image-templates#badge`,
  },
  defaultFieldName: "label",
  getVisual: () => ({ icon: TagIcon, color: "#ec4899" }),
  getSubtitle: (layer: Layer) => layer.label || "Badge",
  presets: [
    {
      id: "badge",
      section: "Dynamic Components",
      title: "Badge",
      description: "Rounded pill tag for ranks, roles, or labels.",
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
