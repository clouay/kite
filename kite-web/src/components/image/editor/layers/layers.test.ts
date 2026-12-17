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
  measureAutoFitFontSize,
  resolveTextFontWeight,
} from "./textLayer";
import {
  EDITOR_FONT_OPTIONS,
  resolveCanvasFontFamily,
} from "@/lib/image/editorFonts";
import { computeLineGeometry } from "@/lib/image/vectorPath";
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

  it("resolves Canvas 2D font families without CSS var()", () => {
    for (const opt of EDITOR_FONT_OPTIONS) {
      const resolved = resolveCanvasFontFamily(opt.value);
      expect(resolved).not.toContain("var(");
      expect(resolved.length).toBeGreaterThan(0);
    }
    expect(resolveCanvasFontFamily("inherit")).toBe("'Inter', sans-serif");
  });

  it("shrinks long text in auto-fit mode and keeps base size when it fits", () => {
    const shrunk = measureAutoFitFontSize(
      "This is a very long heading that will overflow a narrow box",
      48,
      120,
      "Inter",
      "normal",
      "normal",
      0
    );
    expect(shrunk).toBeLessThan(48);
    expect(shrunk).toBeGreaterThanOrEqual(8);

    const unchanged = measureAutoFitFontSize(
      "Hi",
      24,
      400,
      "Inter",
      "normal",
      "normal",
      0
    );
    expect(unchanged).toBe(24);
  });
});

describe("vectorPath geometry", () => {
  it("keeps explicit curve 0 flat on curved lines and shifts elbow bend using curve offset", () => {
    const baseLine: Layer = {
      id: "l-1",
      name: "Line",
      type: "line",
      visible: true,
      x: 0,
      y: 0,
      width: 200,
      height: 100,
      points: [
        { x: 0, y: 0.2 },
        { x: 1, y: 0.8 },
      ],
    };

    const curvedZero = computeLineGeometry({
      ...baseLine,
      line_type: "curved",
      curve: 0,
    });
    // Midpoint (100, 50) without default 35 bend
    expect(curvedZero.controlPoint).toEqual({ x: 100, y: 50 });

    const elbowDefault = computeLineGeometry({
      ...baseLine,
      line_type: "elbow",
      curve: 0,
    });
    expect(elbowDefault.controlPoint).toEqual({ x: 100, y: 50 });

    const elbowShifted = computeLineGeometry({
      ...baseLine,
      line_type: "elbow",
      curve: 50,
    });
    // t = 0.5 + 50/200 = 0.75 -> midX = 150
    expect(elbowShifted.controlPoint).toEqual({ x: 150, y: 50 });
    expect(elbowShifted.svgPath).toContain("L 150.00 20.00");
    expect(elbowShifted.svgPath).toContain("L 150.00 80.00");
  });
});
