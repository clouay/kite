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
import {
  DrawSession,
  hasUnsavedDrawChanges,
  mergeActiveDrawIntoData,
  useImageEditorStore,
} from "./state";
import {
  clampViewportToExtent,
  computeCanvasTranslateExtent,
  computeCanvasZoomBounds,
  computeTwoFingerViewport,
  getTouchMidpointAndDistance,
} from "./viewportGesture";
import {
  computeLayerDropTarget,
  computeNewLayerDataIndex,
} from "./layerReorder";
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
        strokes: [
          {
            points: [
              { x: 0.1, y: 0.1 },
              { x: 0.9, y: 0.9 },
            ],
          },
        ],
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
    undoStack: [],
    redoStack: [],
    isPanning: false,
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

describe("draw session store actions", () => {
  it("supports undo, redo, clear, pan toggle, and commitDrawSession", () => {
    const store = useImageEditorStore.getState();
    store.stopDrawMode();
    store.startDrawMode({ targetLayerId: null, color: "#22c55e" });

    const s1 = [
      {
        points: [
          { x: 10, y: 10, p: 0.5 },
          { x: 60, y: 40, p: 0.5 },
        ],
        color: "#22c55e",
        stroke_width: 4,
        brush_type: "pen",
      },
    ];
    store.setDrawDraftStrokes(s1, true);
    expect(
      useImageEditorStore.getState().drawSession.draftStrokes
    ).toHaveLength(1);
    expect(useImageEditorStore.getState().drawSession.undoStack).toHaveLength(
      1
    );

    store.undoDrawStroke();
    expect(
      useImageEditorStore.getState().drawSession.draftStrokes
    ).toHaveLength(0);
    expect(useImageEditorStore.getState().drawSession.redoStack).toHaveLength(
      1
    );

    store.redoDrawStroke();
    expect(
      useImageEditorStore.getState().drawSession.draftStrokes
    ).toHaveLength(1);

    store.toggleDrawPanning();
    expect(useImageEditorStore.getState().drawSession.isPanning).toBe(true);
    store.setDrawPanning(false);
    expect(useImageEditorStore.getState().drawSession.isPanning).toBe(false);

    const layersBefore =
      useImageEditorStore.getState().template.data.layers.length;
    store.commitDrawSession();
    const afterState = useImageEditorStore.getState();
    expect(afterState.drawSession.active).toBe(false);
    expect(afterState.template.data.layers.length).toBe(layersBefore + 1);
    expect(afterState.template.data.layers.at(-1)?.type).toBe("draw");

    store.startDrawMode({ targetLayerId: null });
    store.setDrawDraftStrokes(s1, true);
    store.clearDrawStrokes();
    expect(
      useImageEditorStore.getState().drawSession.draftStrokes
    ).toHaveLength(0);
    store.stopDrawMode();
  });

  it("reports unsaved draw changes only when active draw work has uncommitted edits", () => {
    const store = useImageEditorStore.getState();
    const s1 = [
      {
        points: [
          { x: 10, y: 10, p: 0.5 },
          { x: 20, y: 20, p: 0.5 },
        ],
        color: "#ffffff",
        stroke_width: 4,
        brush_type: "pen",
      },
    ];
    const s2 = [
      ...s1,
      {
        points: [
          { x: 30, y: 30, p: 0.5 },
          { x: 40, y: 40, p: 0.5 },
        ],
        color: "#ffffff",
        stroke_width: 4,
        brush_type: "pen",
      },
    ];

    // Inactive draw session is never dirty
    store.stopDrawMode();
    expect(
      hasUnsavedDrawChanges(useImageEditorStore.getState().drawSession)
    ).toBe(false);

    // New drawing: clean until a stroke is added
    store.startDrawMode({ targetLayerId: null });
    expect(
      hasUnsavedDrawChanges(useImageEditorStore.getState().drawSession)
    ).toBe(false);
    store.setDrawDraftStrokes(s1, true);
    expect(
      hasUnsavedDrawChanges(useImageEditorStore.getState().drawSession)
    ).toBe(true);
    store.undoDrawStroke();
    expect(
      hasUnsavedDrawChanges(useImageEditorStore.getState().drawSession)
    ).toBe(false);
    store.stopDrawMode();

    // Existing draw layer: preloaded strokes are clean until modified (drawn or cleared)
    store.startDrawMode({ targetLayerId: "existing-draw", draftStrokes: s1 });
    expect(
      hasUnsavedDrawChanges(useImageEditorStore.getState().drawSession)
    ).toBe(false);
    store.setDrawDraftStrokes(s2, true);
    expect(
      hasUnsavedDrawChanges(useImageEditorStore.getState().drawSession)
    ).toBe(true);
    store.undoDrawStroke();
    expect(
      hasUnsavedDrawChanges(useImageEditorStore.getState().drawSession)
    ).toBe(false);

    // Clearing all strokes on an existing draw layer counts as an edit
    store.clearDrawStrokes();
    expect(
      hasUnsavedDrawChanges(useImageEditorStore.getState().drawSession)
    ).toBe(true);
    store.stopDrawMode();
    expect(
      hasUnsavedDrawChanges(useImageEditorStore.getState().drawSession)
    ).toBe(false);
  });
});

describe("two-finger pan and pinch viewport math", () => {
  it("computes container-relative midpoint and minimum-clamped distance", () => {
    const res = getTouchMidpointAndDistance(
      { x: 110, y: 220 },
      { x: 150, y: 250 },
      { left: 10, top: 20 }
    );
    expect(res.midX).toBe(120);
    expect(res.midY).toBe(215);
    expect(res.dist).toBe(50);

    const tiny = getTouchMidpointAndDistance(
      { x: 100, y: 100 },
      { x: 102, y: 103 },
      { left: 0, top: 0 }
    );
    expect(tiny.dist).toBe(10);
  });

  it("handles pure 2-finger pan, pure pinch zoom, combined pan+zoom, and zoom clamping", () => {
    const startVp = { x: 40, y: 60, zoom: 1 };

    // Pure pan (constant distance)
    const panned = computeTwoFingerViewport(
      startVp,
      { x: 100, y: 120 },
      { x: 145, y: 95 },
      100,
      100
    );
    expect(panned.zoom).toBe(1);
    expect(panned.x).toBeCloseTo(85);
    expect(panned.y).toBeCloseTo(35);

    // Pure pinch zoom at fixed midpoint keeps the underlying flow coordinate stationary
    const startMid = { x: 200, y: 160 };
    const flowBefore = {
      x: (startMid.x - startVp.x) / startVp.zoom,
      y: (startMid.y - startVp.y) / startVp.zoom,
    };
    const zoomed = computeTwoFingerViewport(
      startVp,
      startMid,
      startMid,
      100,
      200
    );
    expect(zoomed.zoom).toBe(2);
    const flowAfter = {
      x: (startMid.x - zoomed.x) / zoomed.zoom,
      y: (startMid.y - zoomed.y) / zoomed.zoom,
    };
    expect(flowAfter.x).toBeCloseTo(flowBefore.x);
    expect(flowAfter.y).toBeCloseTo(flowBefore.y);

    // Combined pan + zoom keeps the anchored flow point under the moving midpoint
    const currMid = { x: 260, y: 200 };
    const combined = computeTwoFingerViewport(
      startVp,
      startMid,
      currMid,
      100,
      150
    );
    expect(combined.zoom).toBe(1.5);
    expect((currMid.x - combined.x) / combined.zoom).toBeCloseTo(flowBefore.x);
    expect((currMid.y - combined.y) / combined.zoom).toBeCloseTo(flowBefore.y);

    // Clamps to minZoom and maxZoom
    const clampedMax = computeTwoFingerViewport(
      startVp,
      startMid,
      startMid,
      100,
      1000,
      0.1,
      3
    );
    expect(clampedMax.zoom).toBe(3);
    const clampedMin = computeTwoFingerViewport(
      startVp,
      startMid,
      startMid,
      100,
      1,
      0.1,
      3
    );
    expect(clampedMin.zoom).toBe(0.1);
  });

  it("computes sensible zoom bounds, pan extents, and clamps viewports", () => {
    const standard = computeCanvasZoomBounds(800, 400, 900, 600);
    expect(standard.minZoom).toBeGreaterThanOrEqual(0.25);
    expect(standard.minZoom).toBeLessThanOrEqual(0.5);
    expect(standard.maxZoom).toBe(3);

    const small = computeCanvasZoomBounds(128, 128, 900, 600);
    expect(small.maxZoom).toBe(4);
    expect(small.minZoom).toBe(0.5);

    const huge = computeCanvasZoomBounds(2560, 2560, 900, 600);
    expect(huge.minZoom).toBeGreaterThanOrEqual(0.1);
    expect(huge.minZoom).toBeLessThan(0.25);

    const extent = computeCanvasTranslateExtent(
      800,
      400,
      900,
      600,
      standard.minZoom
    );
    expect(extent[0][0]).toBeLessThan(-400);
    expect(extent[0][1]).toBeLessThan(-400);
    expect(extent[1][0]).toBeGreaterThan(1200);
    expect(extent[1][1]).toBeGreaterThan(800);

    // Clamping pulls far-off pan & zoom back within bounds
    const lost = clampViewportToExtent(
      { x: 50000, y: -50000, zoom: 10 },
      900,
      600,
      standard.minZoom,
      standard.maxZoom,
      extent
    );
    expect(lost.zoom).toBe(standard.maxZoom);
    expect(lost.x).toBeLessThanOrEqual(-extent[0][0] * lost.zoom);
    expect(lost.y).toBeGreaterThanOrEqual(600 - extent[1][1] * lost.zoom);
  });
});

describe("layer reorder hit-testing and index translation", () => {
  // Visual list (top->bottom): [top(vis 0, data 2), mid(vis 1, data 1), bot(vis 2, data 0)]
  const rows = [
    { id: "top", visualIndex: 0, top: 100, height: 48 },
    { id: "mid", visualIndex: 1, top: 152, height: 48 },
    { id: "bot", visualIndex: 2, top: 204, height: 48 },
  ];

  it("translates visual slots to data indices and rejects no-op adjacent slots", () => {
    expect(computeNewLayerDataIndex(0, 0, 3)).toBeNull();
    expect(computeNewLayerDataIndex(0, 1, 3)).toBeNull();
    // Move top visual item (vis 0, data 2) below bottom item (slot 3 -> data 0)
    expect(computeNewLayerDataIndex(0, 3, 3)).toBe(0);
    // Move bottom visual item (vis 2, data 0) above top item (slot 0 -> data 2)
    expect(computeNewLayerDataIndex(2, 0, 3)).toBe(2);
    // Move bottom visual item (vis 2, data 0) between top and mid (slot 1 -> data 1)
    expect(computeNewLayerDataIndex(2, 1, 3)).toBe(1);
  });

  it("resolves pointer hits, gap hits, top/bottom clamping, and same-row cancellation", () => {
    // Dragging "top" above/near itself or adjacent top of "mid" returns null
    expect(computeLayerDropTarget(120, rows, "top", 0, 3)).toBeNull();
    expect(computeLayerDropTarget(160, rows, "top", 0, 3)).toBeNull();

    // Dragging "top" below "bot" -> bottom of vis 2, data index 0
    expect(computeLayerDropTarget(240, rows, "top", 0, 3)).toEqual({
      visualIndex: 2,
      position: "bottom",
      targetSlot: 3,
      newTargetDataIndex: 0,
    });

    // Pointer clamped past bottom of list
    expect(computeLayerDropTarget(500, rows, "top", 0, 3)).toEqual({
      visualIndex: 2,
      position: "bottom",
      targetSlot: 3,
      newTargetDataIndex: 0,
    });

    // Pointer clamped above first row while dragging "bot" -> top of vis 0, data index 2
    expect(computeLayerDropTarget(20, rows, "bot", 2, 3)).toEqual({
      visualIndex: 0,
      position: "top",
      targetSlot: 0,
      newTargetDataIndex: 2,
    });

    // Dragging "bot" (vis 2) onto upper half of "mid" (vis 1) -> top of vis 1, data index 1
    expect(computeLayerDropTarget(160, rows, "bot", 2, 3)).toEqual({
      visualIndex: 1,
      position: "top",
      targetSlot: 1,
      newTargetDataIndex: 1,
    });
  });
});
