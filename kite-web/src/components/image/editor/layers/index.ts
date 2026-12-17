import { LayersIcon } from "lucide-react";
import env from "@/lib/env/client";
import { Layer } from "@/lib/types/image.gen";
import { backgroundLayerDefinition } from "./backgroundLayer";
import { badgeLayerDefinition } from "./badgeLayer";
import { drawLayerDefinition } from "./drawLayer";
import { imageLayerDefinition } from "./imageLayer";
import { lineLayerDefinition } from "./lineLayer";
import { progressBarLayerDefinition } from "./progressBarLayer";
import { repeaterLayerDefinition } from "./repeaterLayer";
import { shapeLayerDefinition } from "./shapeLayer";
import { textLayerDefinition } from "./textLayer";
import {
  AddLayerPreset,
  LayerDefinition,
  LayerMeta,
  LayerVisual,
} from "./types";

export * from "./types";
export * from "./sharedControls";

export const LAYER_DEFINITION_LIST: LayerDefinition[] = [
  textLayerDefinition,
  imageLayerDefinition,
  shapeLayerDefinition,
  lineLayerDefinition,
  drawLayerDefinition,
  backgroundLayerDefinition,
  progressBarLayerDefinition,
  badgeLayerDefinition,
  repeaterLayerDefinition,
];

export const LAYER_DEFINITIONS: Record<string, LayerDefinition> =
  Object.fromEntries(LAYER_DEFINITION_LIST.map((def) => [def.type, def]));

const DEFAULT_LAYER_META: LayerMeta = {
  title: "Layer",
  description: "Customize appearance and positioning for this layer.",
  docsPage: `${env.NEXT_PUBLIC_DOCS_LINK}/reference/image-templates#layers`,
};

export function getLayerDefinition(type: string): LayerDefinition | undefined {
  return LAYER_DEFINITIONS[type];
}

export function getLayerVisual(
  type: Layer["type"],
  shapeType?: string
): LayerVisual {
  const def = LAYER_DEFINITIONS[type];
  if (def) return def.getVisual(shapeType);
  return { icon: LayersIcon, color: "#64748b" };
}

export function getLayerSubtitle(layer: Layer): string | null {
  const def = LAYER_DEFINITIONS[layer.type];
  return def ? def.getSubtitle(layer) : null;
}

export function getLayerMeta(type: string): LayerMeta {
  return LAYER_DEFINITIONS[type]?.meta || DEFAULT_LAYER_META;
}

const SECTION_ORDER: Array<AddLayerPreset["section"]> = [
  "Elements",
  "Dynamic Components",
];

const ALL_PRESETS: AddLayerPreset[] = LAYER_DEFINITION_LIST.flatMap(
  (def) => def.presets
);

export const ADD_LAYER_SECTIONS: Array<{
  title: AddLayerPreset["section"];
  items: AddLayerPreset[];
}> = SECTION_ORDER.map((sectionTitle) => ({
  title: sectionTitle,
  items: ALL_PRESETS.filter((preset) => preset.section === sectionTitle),
}));

const LEGACY_PRESET_OVERRIDES: Record<
  string,
  { baseType: Layer["type"]; patch: Partial<Layer> }
> = {
  dynamic_text: {
    baseType: "text",
    patch: {
      name: "Dynamic Text",
      width: 280,
      content: "{{user.username}}",
      color: "#5865F2",
      auto_fit: true,
    },
  },
  progress_ring: {
    baseType: "progress_bar",
    patch: {
      name: "Progress Ring",
      progress_style: "ring",
      width: 110,
      height: 110,
      show_text: true,
      font_size: 16,
    },
  },
  progress_segmented: {
    baseType: "progress_bar",
    patch: {
      name: "Segmented Bar",
      progress_style: "segmented",
      width: 340,
      height: 22,
      fill_color: "#57f287",
      border_radius: 4,
    },
  },
  circle: {
    baseType: "shape",
    patch: {
      name: "Circle",
      shape_type: "circle",
      freeform: false,
      width: 120,
      height: 120,
      color: "#5865F2",
      border_radius: 9999,
      border_width: 0,
    },
  },
  hexagon: {
    baseType: "shape",
    patch: {
      name: "Hexagon",
      shape_type: "hexagon",
      freeform: false,
      width: 120,
      height: 120,
      color: "#5865F2",
      border_width: 0,
    },
  },
  diamond: {
    baseType: "shape",
    patch: {
      name: "Diamond",
      shape_type: "diamond",
      freeform: false,
      width: 120,
      height: 120,
      color: "#eb459e",
      border_width: 0,
    },
  },
  star: {
    baseType: "shape",
    patch: {
      name: "Star",
      shape_type: "star",
      freeform: false,
      width: 100,
      height: 100,
      color: "#faa61a",
      border_width: 0,
    },
  },
};

export function createLayerFromPreset(
  presetId: string,
  template: { width: number; height: number; data?: { layers?: Layer[] } }
): Omit<Layer, "id"> | null {
  const layers = template.data?.layers || [];
  const nonBgCount = layers.filter((l) => l.type !== "background").length;
  const step = (nonBgCount % 8) * 24;

  const baseCenterX = Math.round(template.width / 2 - 120);
  const baseCenterY = Math.round(template.height / 2 - 24);

  const artboardCenterX = Math.max(
    20,
    Math.min(template.width - 240, baseCenterX + step)
  );
  const artboardCenterY = Math.max(
    20,
    Math.min(template.height - 80, baseCenterY + step)
  );

  const ctx = {
    x: artboardCenterX,
    y: artboardCenterY,
    canvasWidth: template.width,
    canvasHeight: template.height,
  };

  const legacyAlias = LEGACY_PRESET_OVERRIDES[presetId];
  const preset =
    ALL_PRESETS.find((p) => p.id === presetId) ||
    LAYER_DEFINITIONS[legacyAlias?.baseType || presetId]?.presets[0];
  if (!preset) return null;

  const created = preset.create(ctx);

  return {
    visible: true,
    opacity: 1,
    x: artboardCenterX,
    y: artboardCenterY,
    width: 200,
    height: 50,
    ...created,
    ...(legacyAlias?.patch || {}),
  };
}
