import { LayersIcon } from "lucide-react";
import { Layer } from "@/lib/types/image.gen";
import { backgroundLayerDefinition } from "./backgroundLayer";
import { badgeLayerDefinition } from "./badgeLayer";
import { imageLayerDefinition } from "./imageLayer";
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
  docsPage: "https://docs.kitebot.io/image-generation/layers",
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
  "Core Elements",
  "Components & Dynamic",
  "Shapes & Containers",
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

  const preset =
    ALL_PRESETS.find((p) => p.id === presetId) ||
    LAYER_DEFINITIONS[presetId]?.presets[0];
  if (!preset) return null;

  const created = preset.create({
    x: artboardCenterX,
    y: artboardCenterY,
    canvasWidth: template.width,
    canvasHeight: template.height,
  });

  return {
    visible: true,
    opacity: 1,
    x: artboardCenterX,
    y: artboardCenterY,
    width: 200,
    height: 50,
    ...created,
  };
}
