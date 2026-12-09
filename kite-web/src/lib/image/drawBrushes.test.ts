import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DrawBrushType,
  computeStrokeOutline,
  getSvgPathFromOutline,
} from "./drawBrushes";
import {
  IMAGE_INTERACTION_MODE_STORAGE_KEY,
  loadCanvasInteractionMode,
  saveCanvasInteractionMode,
} from "./interactionMode";
import {
  denormalizeDrawStrokes,
  normalizeStrokesToLayerBox,
} from "./vectorPath";
import { DrawSession, mergeActiveDrawIntoData } from "./state";
import { ImageData, Layer } from "@/lib/types/image.gen";

describe("draw brush outlines and normalization", () => {
  const samplePoints = [
    { x: 10, y: 20, p: 0.35 },
    { x: 40, y: 30, p: 0.65 },
    { x: 80, y: 25, p: 0.8 },
    { x: 120, y: 40, p: 0.45 },
  ];

  it("computes closed outline polygons for vector/textured brushes and empty for spray", () => {
    const polygonBrushes: DrawBrushType[] = [
      "pen",
      "pencil",
      "marker",
      "highlighter",
      "brush",
      "crayon",
    ];
    for (const brush of polygonBrushes) {
      const outline = computeStrokeOutline(samplePoints, brush, 10);
      expect(outline.length).toBeGreaterThanOrEqual(3);
      const path = getSvgPathFromOutline(outline);
      expect(path.startsWith("M ")).toBe(true);
      expect(path.includes(" Q ")).toBe(true);
      expect(path.endsWith(" Z")).toBe(true);
    }

    expect(computeStrokeOutline(samplePoints, "spray", 14)).toEqual([]);
    expect(computeStrokeOutline([samplePoints[0]], "pen", 8)).toEqual([]);
  });

  it("preserves pressure and outline through box normalization and denormalization", () => {
    const outline = computeStrokeOutline(samplePoints, "brush", 12);
    const box = normalizeStrokesToLayerBox([
      {
        points: samplePoints,
        outline,
        brush_type: "brush",
        stroke_width: 12,
        color: "#f97316",
        opacity: 0.9,
      },
    ]);

    expect(box).not.toBeNull();
    expect(box!.strokes[0].outline?.length).toBe(outline.length);
    expect(box!.strokes[0].points[0].p).toBeCloseTo(0.35, 2);

    const mockLayer = {
      id: "draw-1",
      name: "Drawing",
      type: "draw",
      visible: true,
      opacity: 1,
      x: box!.x,
      y: box!.y,
      width: box!.width,
      height: box!.height,
      strokes: box!.strokes,
    } as Layer;

    const restored = denormalizeDrawStrokes(mockLayer);
    expect(restored).toHaveLength(1);
    expect(restored[0].outline?.length).toBe(outline.length);
    expect(restored[0].points[0].p).toBeCloseTo(0.35, 2);
    expect(restored[0].points[0].x).toBeCloseTo(samplePoints[0].x, 0);
    expect(restored[0].points[0].y).toBeCloseTo(samplePoints[0].y, 0);
  });
});

describe("canvas interaction mode persistence", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("persists and reloads select/pan mode in localStorage with safe fallback", () => {
    const backing = new Map<string, string>();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (k: string) => backing.get(k) ?? null,
        setItem: (k: string, v: string) => {
          backing.set(k, v);
        },
      },
    });

    expect(loadCanvasInteractionMode()).toBe("select");

    saveCanvasInteractionMode("pan");
    expect(backing.get(IMAGE_INTERACTION_MODE_STORAGE_KEY)).toBe("pan");
    expect(loadCanvasInteractionMode()).toBe("pan");

    backing.set(IMAGE_INTERACTION_MODE_STORAGE_KEY, "invalid");
    expect(loadCanvasInteractionMode()).toBe("select");

    saveCanvasInteractionMode("select");
    expect(loadCanvasInteractionMode()).toBe("select");
  });
});

describe("mergeActiveDrawIntoData", () => {
  const baseData: ImageData = {
    version: 1,
    layers: [
      {
        id: "bg-1",
        name: "Background",
        type: "background",
        visible: true,
        opacity: 1,
        x: 0,
        y: 0,
        width: 800,
        height: 400,
        color: "#000000",
      },
      {
        id: "draw-existing",
        name: "Existing Draw",
        type: "draw",
        visible: true,
        opacity: 1,
        x: 10,
        y: 10,
        width: 50,
        height: 50,
        strokes: [{ points: [{ x: 0.1, y: 0.1 }, { x: 0.9, y: 0.9 }] }],
      },
    ],
  };

  const baseSession: DrawSession = {
    active: true,
    targetLayerId: null,
    tool: "draw",
    brushType: "pen",
    straightLine: false,
    color: "{{avatar.dominant}}",
    strokeWidth: 6,
    opacity: 1,
    dashStyle: "solid",
    smooth: true,
    draftStrokes: [
      {
        points: [
          { x: 20, y: 20, p: 0.5 },
          { x: 100, y: 60, p: 0.7 },
        ],
        color: "{{avatar.dominant}}",
        stroke_width: 6,
        brush_type: "pen",
      },
    ],
  };

  it("returns original data when draw session is inactive", () => {
    const inactive = { ...baseSession, active: false };
    expect(mergeActiveDrawIntoData(baseData, inactive)).toBe(baseData);
  });

  it("appends a preview draw layer when creating a new drawing", () => {
    const merged = mergeActiveDrawIntoData(baseData, baseSession);
    expect(merged.layers).toHaveLength(3);
    const appended = merged.layers[2];
    expect(appended.type).toBe("draw");
    expect(appended.id).toBe("__draw_preview__");
    expect(appended.color).toBe("{{avatar.dominant}}");
    expect(appended.strokes?.length).toBe(1);
  });

  it("updates target layer in place and removes it if draft strokes are empty", () => {
    const editingSession: DrawSession = {
      ...baseSession,
      targetLayerId: "draw-existing",
    };
    const updated = mergeActiveDrawIntoData(baseData, editingSession);
    expect(updated.layers).toHaveLength(2);
    expect(updated.layers[1].id).toBe("draw-existing");
    expect(updated.layers[1].strokes?.[0].color).toBe("{{avatar.dominant}}");

    const clearedSession: DrawSession = {
      ...editingSession,
      draftStrokes: [],
    };
    const removed = mergeActiveDrawIntoData(baseData, clearedSession);
    expect(removed.layers).toHaveLength(1);
    expect(removed.layers[0].id).toBe("bg-1");
  });
});
