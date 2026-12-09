import { describe, expect, it } from "vitest";
import {
  ADD_LAYER_SECTIONS,
  LAYER_DEFINITIONS,
  createLayerFromPreset,
  getLayerMeta,
  getLayerSubtitle,
  getLayerVisual,
} from "./index";
import {
  getTextAlignment,
  getTextStrokeStyle,
  resolveTextFontWeight,
} from "./textLayer";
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

describe("text layer rendering parity", () => {
  it("paints text stroke behind fill and doubles width capped at 8px", () => {
    expect(getTextStrokeStyle(0, "#000000")).toEqual({});
    expect(getTextStrokeStyle(3, undefined)).toEqual({});
    expect(getTextStrokeStyle(3, "#000000")).toEqual({
      WebkitTextStroke: "6px #000000",
      paintOrder: "stroke fill",
    });
    expect(getTextStrokeStyle(12, "#112233")).toEqual({
      WebkitTextStroke: "16px #112233",
      paintOrder: "stroke fill",
    });
  });

  it("normalizes horizontal and vertical text alignments", () => {
    expect(getTextAlignment(undefined, undefined)).toEqual({
      hAlign: "left",
      vAlign: "middle",
    });
    expect(getTextAlignment(" Center ", " TOP ")).toEqual({
      hAlign: "center",
      vAlign: "top",
    });
    expect(getTextAlignment("top-right", undefined)).toEqual({
      hAlign: "right",
      vAlign: "top",
    });
    expect(getTextAlignment("middle", "bottom")).toEqual({
      hAlign: "center",
      vAlign: "bottom",
    });
  });

  it("disables faux-bold on single-weight 400 bundled fonts", () => {
    expect(resolveTextFontWeight("'Press Start 2P', monospace", "bold")).toBe(
      "normal"
    );
    expect(resolveTextFontWeight("'Bebas Neue', sans-serif", "700")).toBe(
      "normal"
    );
    expect(resolveTextFontWeight("Montserrat, sans-serif", "bold")).toBe(
      "bold"
    );
    expect(resolveTextFontWeight(undefined, undefined)).toBe("normal");
  });
});
