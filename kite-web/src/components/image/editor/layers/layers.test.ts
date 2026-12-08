import { describe, expect, it } from "vitest";
import {
  ADD_LAYER_SECTIONS,
  LAYER_DEFINITIONS,
  createLayerFromPreset,
  getLayerMeta,
  getLayerSubtitle,
  getLayerVisual,
} from "./index";
import { Layer } from "@/lib/types/image.gen";

describe("layer registry", () => {
  const expectedTypes: Array<Layer["type"]> = [
    "text",
    "image",
    "shape",
    "line",
    "draw",
    "background",
    "progress_bar",
    "badge",
    "repeater",
  ];

  it("registers all 9 layer definitions", () => {
    for (const type of expectedTypes) {
      expect(LAYER_DEFINITIONS[type]).toBeDefined();
      expect(LAYER_DEFINITIONS[type].type).toBe(type);
      expect(LAYER_DEFINITIONS[type].CanvasComponent).toBeTruthy();
      expect(LAYER_DEFINITIONS[type].SettingsComponent).toBeTruthy();
    }
  });

  it("exposes 9 consolidated blocks across Elements and Dynamic Components", () => {
    expect(ADD_LAYER_SECTIONS.map((s) => s.title)).toEqual([
      "Elements",
      "Dynamic Components",
    ]);

    const presetIds = ADD_LAYER_SECTIONS.flatMap((s) =>
      s.items.map((item) => item.id)
    );
    expect(presetIds).toHaveLength(9);
    expect(new Set(presetIds).size).toBe(9);

    const legacyAliases = [
      "dynamic_text",
      "progress_ring",
      "progress_segmented",
      "circle",
      "hexagon",
      "diamond",
      "star",
    ];

    for (const presetId of [...presetIds, ...legacyAliases]) {
      const layer = createLayerFromPreset(presetId, {
        width: 800,
        height: 360,
        data: { layers: [] },
      });
      expect(layer).not.toBeNull();
      expect(Number.isFinite(layer!.x)).toBe(true);
      expect(Number.isFinite(layer!.y)).toBe(true);
      expect(Number.isFinite(layer!.width)).toBe(true);
      expect(Number.isFinite(layer!.height)).toBe(true);
      expect(layer!.width).toBeGreaterThan(0);
      expect(layer!.height).toBeGreaterThan(0);
      expect(JSON.stringify(layer)).not.toContain("cdn.discordapp.com");
    }
  });

  it("provides valid visuals, metadata, and subtitles for every layer type", () => {
    for (const type of expectedTypes) {
      const visual = getLayerVisual(type);
      expect(visual.icon).toBeTruthy();
      expect(visual.color).toMatch(/^#/);

      const meta = getLayerMeta(type);
      expect(meta.title.length).toBeGreaterThan(0);
      expect(meta.description.length).toBeGreaterThan(0);

      const created = createLayerFromPreset(type, {
        width: 800,
        height: 360,
        data: { layers: [] },
      });
      expect(created).not.toBeNull();
      const subtitle = getLayerSubtitle({ id: "test-1", ...created! } as Layer);
      expect(typeof subtitle === "string" || subtitle === null).toBe(true);
    }

    for (const shapeType of ["circle", "hexagon", "diamond", "star"]) {
      const shapeVisual = getLayerVisual("shape", shapeType);
      expect(shapeVisual.icon).toBeTruthy();
      expect(shapeVisual.color).toMatch(/^#/);
    }
  });
});
