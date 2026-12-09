import { create } from "zustand";
import { ImageTemplate } from "@/lib/types/wire.gen";
import { ImageData, Layer } from "@/lib/types/image.gen";
import {
  DEFAULT_PLACEHOLDER_PHOTO,
  extractTemplateInputs,
} from "./placeholders";
import { DrawBrushType, getBrushPreset } from "./drawBrushes";
import {
  StrokeInput,
  denormalizeDrawStrokes,
  normalizeStrokesToLayerBox,
} from "./vectorPath";

export { DEFAULT_PLACEHOLDER_PHOTO };

interface HistoryState {
  past: ImageTemplate[];
  future: ImageTemplate[];
}

export type LayerAlignMode =
  | "left"
  | "center-x"
  | "right"
  | "top"
  | "center-y"
  | "bottom"
  | "distribute-x"
  | "distribute-y";

export interface DrawSession {
  active: boolean;
  targetLayerId: string | null;
  tool: "draw" | "eraser";
  brushType: DrawBrushType;
  straightLine: boolean;
  color: string;
  strokeWidth: number;
  opacity: number;
  dashStyle: "solid" | "dashed" | "dotted";
  smooth: boolean;
  draftStrokes: StrokeInput[];
  undoStack: StrokeInput[][];
  redoStack: StrokeInput[][];
  isPanning: boolean;
}

export function mergeActiveDrawIntoData(
  data: ImageData,
  drawSession: DrawSession
): ImageData {
  if (!drawSession.active) return data;
  const draft = drawSession.draftStrokes || [];
  const box = normalizeStrokesToLayerBox(draft);

  if (drawSession.targetLayerId) {
    if (!box) {
      return {
        ...data,
        layers: (data.layers || []).filter(
          (l) => l.id !== drawSession.targetLayerId
        ),
      };
    }
    return {
      ...data,
      layers: (data.layers || []).map((l) =>
        l.id === drawSession.targetLayerId
          ? {
              ...l,
              rotation: 0,
              x: box.x,
              y: box.y,
              width: box.width,
              height: box.height,
              strokes: box.strokes,
              brush_type: drawSession.brushType,
              smooth: drawSession.smooth,
            }
          : l
      ),
    };
  }

  if (!box) return data;

  const previewLayer: Layer = {
    id: "__draw_preview__",
    name: "Drawing",
    type: "draw",
    visible: true,
    opacity: 1,
    freeform: true,
    color: drawSession.color,
    stroke_width: drawSession.strokeWidth,
    brush_type: drawSession.brushType,
    line_cap: getBrushPreset(drawSession.brushType).lineCap,
    dash_style: drawSession.dashStyle,
    smooth: drawSession.smooth,
    x: box.x,
    y: box.y,
    width: box.width,
    height: box.height,
    strokes: box.strokes,
  };
  return {
    ...data,
    layers: [...(data.layers || []), previewLayer],
  };
}

export function hasUnsavedDrawChanges(drawSession: DrawSession): boolean {
  return (
    drawSession.active &&
    (drawSession.targetLayerId
      ? drawSession.undoStack.length > 0
      : drawSession.draftStrokes.length > 0)
  );
}

export interface ImageEditorState {
  template: ImageTemplate;
  selectedLayerId: string | null;
  selectedLayerIds: string[];
  highlightedLayerId: string | null;
  zoom: number;
  drawSession: DrawSession;
  history: HistoryState;
  hasUnsavedChanges: boolean;
  startDrawMode: (opts?: Partial<Omit<DrawSession, "active">>) => void;
  updateDrawSession: (patch: Partial<Omit<DrawSession, "active">>) => void;
  setDrawDraftStrokes: (strokes: StrokeInput[], recordUndo?: boolean) => void;
  pushDrawUndoSnapshot: (snapshot: StrokeInput[]) => void;
  undoDrawStroke: () => void;
  redoDrawStroke: () => void;
  clearDrawStrokes: () => void;
  setDrawPanning: (panning: boolean) => void;
  toggleDrawPanning: () => void;
  commitDrawSession: () => void;
  stopDrawMode: () => void;

  // Actions
  setName: (name: string) => void;
  setDescription: (description: string) => void;
  setDimensions: (width: number, height: number) => void;
  setCanvasBorderRadius: (borderRadius: number) => void;
  setFormat: (format: string) => void;
  setSelectedLayerId: (id: string | null) => void;
  setSelectedLayerIds: (ids: string[]) => void;
  toggleLayerSelection: (id: string) => void;
  selectLayerRange: (fromId: string, toId: string) => void;
  selectAllLayers: () => void;
  setHighlightedLayerId: (id: string | null) => void;
  setZoom: (zoom: number) => void;
  setHasUnsavedChanges: (hasChanges: boolean) => void;

  beginAction: () => void;
  endAction: () => void;
  addLayer: (
    layer: Partial<Layer> & { type: Layer["type"]; name: string }
  ) => void;
  updateLayer: (id: string, updates: Partial<Layer>) => void;
  updateLayers: (ids: string[], updates: Partial<Layer>) => void;
  updateLayerTransient: (id: string, updates: Partial<Layer>) => void;
  updateLayersTransient: (updates: Record<string, Partial<Layer>>) => void;
  renameLayerId: (oldId: string, newId: string) => void;
  commitLayerChange: () => void;
  removeLayer: (id: string) => void;
  removeLayers: (ids: string[]) => void;
  duplicateLayer: (id: string) => void;
  duplicateLayers: (ids: string[]) => void;
  alignLayers: (ids: string[], mode: LayerAlignMode) => void;
  reorderLayer: (id: string, toIndex: number) => void;
  reorderLayers: (fromIndex: number, toIndex: number) => void;
  setSampleData: (sampleData: Record<string, any>) => void;
  replaceAll: (template: ImageTemplate) => void;
  applyPreset: (preset: {
    width: number;
    height: number;
    format?: string;
    data: ImageData;
    sample_data?: Record<string, any>;
  }) => void;

  undo: () => void;
  redo: () => void;
  canUndo: () => boolean;
  canRedo: () => boolean;
}

export function normalizeImageFormat(format?: string): "png" | "jpeg" {
  const f = (format || "").trim().toLowerCase();
  return f === "jpg" || f === "jpeg" ? "jpeg" : "png";
}

export interface PlaceholderMeta {
  key: string;
  isImage: boolean;
  isNumeric: boolean;
  isMax: boolean;
  fallbackValue: any;
}

export function extractPlaceholdersFromLayers(
  layers: Layer[]
): Map<string, PlaceholderMeta> {
  const map = new Map<string, PlaceholderMeta>();
  for (const input of extractTemplateInputs(layers)) {
    map.set(input.key, {
      key: input.key,
      isImage: input.isImage,
      isNumeric: input.isNumeric,
      isMax: input.isMax,
      fallbackValue: input.fallbackValue,
    });
  }
  return map;
}

export function syncSampleDataWithLayers(
  layers: Layer[],
  currentSampleData: Record<string, any> = {}
): Record<string, any> {
  const placeholders = extractPlaceholdersFromLayers(layers);
  const nextData: Record<string, any> = {};

  for (const [key, meta] of placeholders.entries()) {
    let existingVal = currentSampleData[key];

    if (existingVal === undefined && key.includes(".")) {
      const parts = key.split(".");
      let cur: any = currentSampleData;
      for (const part of parts) {
        if (cur == null || typeof cur !== "object") {
          cur = undefined;
          break;
        }
        cur = cur[part];
      }
      existingVal = cur;
    }

    if (existingVal !== undefined && existingVal !== null) {
      if (meta.isImage) {
        const sVal = String(existingVal).trim();
        if (
          sVal.includes("unsplash.com") ||
          (!sVal.startsWith("http://") &&
            !sVal.startsWith("https://") &&
            !sVal.startsWith("data:") &&
            !sVal.startsWith("blob:") &&
            !sVal.startsWith("/"))
        ) {
          nextData[key] = DEFAULT_PLACEHOLDER_PHOTO;
        } else {
          nextData[key] = existingVal;
        }
      } else if (meta.isNumeric) {
        const parsed = Number(existingVal);
        if (
          isNaN(parsed) ||
          (typeof existingVal === "string" && existingVal.startsWith("Sample "))
        ) {
          nextData[key] = meta.fallbackValue;
        } else {
          nextData[key] =
            typeof existingVal === "string" && !isNaN(Number(existingVal))
              ? Number(existingVal)
              : existingVal;
        }
      } else {
        nextData[key] = existingVal;
      }
    } else {
      nextData[key] = meta.fallbackValue;
    }
  }

  return nextData;
}

const defaultTemplate: ImageTemplate = {
  id: "",
  app_id: "",
  name: "New Image Template",
  description: null,
  width: 800,
  height: 400,
  format: "png",
  data: {
    layers: [],
  },
  sample_data: {},
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

let continuousTimer: any = null;
let continuousSnapshot: ImageTemplate | null = null;
let actionSnapshot: ImageTemplate | null = null;

function flushContinuous(get: () => ImageEditorState, set: any) {
  if (continuousTimer) {
    clearTimeout(continuousTimer);
    continuousTimer = null;
  }
  if (continuousSnapshot) {
    const snap = continuousSnapshot;
    continuousSnapshot = null;
    const current = get().template;
    if (JSON.stringify(snap) !== JSON.stringify(current)) {
      set((state: ImageEditorState) => ({
        hasUnsavedChanges: true,
        history: {
          past: [...state.history.past.slice(-50), snap],
          future: [],
        },
      }));
    }
  }
}

export const useImageEditorStore = create<ImageEditorState>((set, get) => ({
  template: defaultTemplate,
  selectedLayerId: null,
  selectedLayerIds: [],
  highlightedLayerId: null,
  zoom: 1,
  drawSession: {
    active: false,
    targetLayerId: null,
    tool: "draw",
    brushType: "pen",
    straightLine: false,
    color: "#ffffff",
    strokeWidth: 4,
    opacity: 1,
    dashStyle: "solid",
    smooth: true,
    draftStrokes: [],
    undoStack: [],
    redoStack: [],
    isPanning: false,
  },
  hasUnsavedChanges: false,
  startDrawMode: (opts) =>
    set((state) => {
      let initialDraft = opts?.draftStrokes ?? [];
      if (opts?.draftStrokes === undefined && opts?.targetLayerId) {
        const targetLayer = state.template.data.layers.find(
          (l) => l.id === opts.targetLayerId
        );
        if (targetLayer && targetLayer.type === "draw") {
          initialDraft = denormalizeDrawStrokes(targetLayer);
        }
      }
      return {
        selectedLayerId: opts?.targetLayerId ?? null,
        selectedLayerIds: opts?.targetLayerId ? [opts.targetLayerId] : [],
        drawSession: {
          ...state.drawSession,
          tool: "draw",
          ...opts,
          draftStrokes: initialDraft,
          undoStack: [],
          redoStack: [],
          isPanning: false,
          active: true,
        },
      };
    }),
  updateDrawSession: (patch) =>
    set((state) => ({
      drawSession: { ...state.drawSession, ...patch },
    })),
  setDrawDraftStrokes: (strokes, recordUndo = false) =>
    set((state) => ({
      drawSession: {
        ...state.drawSession,
        draftStrokes: strokes,
        ...(recordUndo
          ? {
              undoStack: [
                ...state.drawSession.undoStack,
                state.drawSession.draftStrokes,
              ],
              redoStack: [],
            }
          : {}),
      },
    })),
  pushDrawUndoSnapshot: (snapshot) =>
    set((state) => ({
      drawSession: {
        ...state.drawSession,
        undoStack: [...state.drawSession.undoStack, snapshot],
        redoStack: [],
      },
    })),
  undoDrawStroke: () =>
    set((state) => {
      const { undoStack, redoStack, draftStrokes } = state.drawSession;
      if (undoStack.length === 0) return state;
      const previous = undoStack[undoStack.length - 1];
      return {
        drawSession: {
          ...state.drawSession,
          draftStrokes: previous,
          undoStack: undoStack.slice(0, -1),
          redoStack: [...redoStack, draftStrokes],
        },
      };
    }),
  redoDrawStroke: () =>
    set((state) => {
      const { undoStack, redoStack, draftStrokes } = state.drawSession;
      if (redoStack.length === 0) return state;
      const next = redoStack[redoStack.length - 1];
      return {
        drawSession: {
          ...state.drawSession,
          draftStrokes: next,
          undoStack: [...undoStack, draftStrokes],
          redoStack: redoStack.slice(0, -1),
        },
      };
    }),
  clearDrawStrokes: () =>
    set((state) => {
      if (state.drawSession.draftStrokes.length === 0) return state;
      return {
        drawSession: {
          ...state.drawSession,
          draftStrokes: [],
          undoStack: [
            ...state.drawSession.undoStack,
            state.drawSession.draftStrokes,
          ],
          redoStack: [],
        },
      };
    }),
  setDrawPanning: (panning) =>
    set((state) => ({
      drawSession: { ...state.drawSession, isPanning: panning },
    })),
  toggleDrawPanning: () =>
    set((state) => ({
      drawSession: {
        ...state.drawSession,
        isPanning: !state.drawSession.isPanning,
      },
    })),
  commitDrawSession: () => {
    const state = get();
    const { drawSession, template } = state;
    if (!drawSession.active) return;

    const currentStrokes = drawSession.draftStrokes || [];
    if (drawSession.targetLayerId) {
      const targetLayer = template.data.layers.find(
        (l) => l.id === drawSession.targetLayerId
      );
      if (targetLayer && targetLayer.type === "draw") {
        if (currentStrokes.length === 0) {
          state.removeLayer(targetLayer.id);
          state.stopDrawMode();
          return;
        }
        const box = normalizeStrokesToLayerBox(currentStrokes);
        if (box) {
          state.updateLayer(targetLayer.id, {
            rotation: 0,
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
            strokes: box.strokes,
            brush_type: drawSession.brushType,
            smooth: drawSession.smooth,
          });
          state.setSelectedLayerId(targetLayer.id);
          state.stopDrawMode();
          return;
        }
      }
    }

    if (currentStrokes.length === 0) {
      state.stopDrawMode();
      return;
    }

    const box = normalizeStrokesToLayerBox(currentStrokes);
    if (box) {
      state.addLayer({
        name: "Drawing",
        type: "draw",
        color: drawSession.color,
        stroke_width: drawSession.strokeWidth,
        brush_type: drawSession.brushType,
        line_cap: getBrushPreset(drawSession.brushType).lineCap,
        dash_style: drawSession.dashStyle,
        smooth: drawSession.smooth,
        opacity: 1,
        freeform: true,
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        strokes: box.strokes,
      });
    }
    state.stopDrawMode();
  },
  stopDrawMode: () =>
    set((state) => ({
      drawSession: {
        ...state.drawSession,
        active: false,
        targetLayerId: null,
        draftStrokes: [],
        undoStack: [],
        redoStack: [],
        isPanning: false,
      },
    })),
  history: {
    past: [],
    future: [],
  },

  setHasUnsavedChanges: (hasUnsavedChanges) => set({ hasUnsavedChanges }),

  beginAction: () => {
    flushContinuous(get, set);
    if (!actionSnapshot) {
      actionSnapshot = JSON.parse(JSON.stringify(get().template));
    }
  },

  endAction: () => {
    if (continuousTimer) {
      clearTimeout(continuousTimer);
      continuousTimer = null;
    }
    if (actionSnapshot) {
      const snap = actionSnapshot;
      actionSnapshot = null;
      const current = get().template;
      if (JSON.stringify(snap) !== JSON.stringify(current)) {
        set((state) => ({
          hasUnsavedChanges: true,
          history: {
            past: [...state.history.past.slice(-50), snap],
            future: [],
          },
        }));
      }
    }
  },

  setName: (name) => {
    flushContinuous(get, set);
    const current = get().template;
    set((state) => ({
      hasUnsavedChanges: true,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      template: { ...current, name },
    }));
  },

  setDescription: (description) => {
    flushContinuous(get, set);
    const current = get().template;
    set((state) => ({
      hasUnsavedChanges: true,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      template: { ...current, description },
    }));
  },

  setDimensions: (width, height) => {
    flushContinuous(get, set);
    const clampedW = Math.min(2560, Math.max(16, Math.round(width)));
    const clampedH = Math.min(2560, Math.max(16, Math.round(height)));
    const current = get().template;
    const layers = current.data.layers.map((l: Layer) =>
      l.type === "background"
        ? { ...l, width: clampedW, height: clampedH }
        : l
    );
    const data = { ...current.data, layers };
    set((state) => ({
      hasUnsavedChanges: true,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      template: { ...current, width: clampedW, height: clampedH, data },
    }));
  },

  setCanvasBorderRadius: (borderRadius) => {
    flushContinuous(get, set);
    const current = get().template;
    const r = Math.max(0, borderRadius);
    const layers = current.data.layers.map((l: Layer) =>
      l.type === "background" ? { ...l, border_radius: r } : l
    );
    const data = { ...current.data, border_radius: r, layers };
    set((state) => ({
      hasUnsavedChanges: true,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      template: { ...current, data },
    }));
  },

  setFormat: (format) => {
    flushContinuous(get, set);
    const current = get().template;
    set((state) => ({
      hasUnsavedChanges: true,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      template: { ...current, format },
    }));
  },

  setSelectedLayerId: (id) =>
    set({
      selectedLayerId: id,
      selectedLayerIds: id && id !== "canvas" ? [id] : [],
    }),

  setSelectedLayerIds: (ids) =>
    set((state) => {
      const validSet = new Set(
        state.template.data.layers.map((l: Layer) => l.id)
      );
      const unique: string[] = [];
      const seen = new Set<string>();
      for (const id of ids) {
        if (id && id !== "canvas" && validSet.has(id) && !seen.has(id)) {
          seen.add(id);
          unique.push(id);
        }
      }
      return {
        selectedLayerIds: unique,
        selectedLayerId: unique[0] ?? null,
      };
    }),

  toggleLayerSelection: (id) =>
    set((state) => {
      if (!id || id === "canvas") return state;
      const validSet = new Set(
        state.template.data.layers.map((l: Layer) => l.id)
      );
      if (!validSet.has(id)) return state;
      const base =
        state.selectedLayerIds.length > 0
          ? state.selectedLayerIds
          : state.selectedLayerId && state.selectedLayerId !== "canvas"
          ? [state.selectedLayerId]
          : [];
      const exists = base.includes(id);
      const next = exists ? base.filter((x) => x !== id) : [...base, id];
      return {
        selectedLayerIds: next,
        selectedLayerId: next[0] ?? null,
      };
    }),

  selectLayerRange: (fromId, toId) =>
    set((state) => {
      const visualOrder = [...state.template.data.layers].reverse();
      const idxA = visualOrder.findIndex((l: Layer) => l.id === fromId);
      const idxB = visualOrder.findIndex((l: Layer) => l.id === toId);
      if (idxA === -1 || idxB === -1) {
        return {
          selectedLayerIds: toId ? [toId] : [],
          selectedLayerId: toId ?? null,
        };
      }
      const start = Math.min(idxA, idxB);
      const end = Math.max(idxA, idxB);
      const slice = visualOrder.slice(start, end + 1).map((l: Layer) => l.id);
      return {
        selectedLayerIds: slice,
        selectedLayerId: slice[0] ?? null,
      };
    }),

  selectAllLayers: () =>
    set((state) => {
      const layers = state.template.data.layers as Layer[];
      let matching = layers
        .filter(
          (l) =>
            l.visible !== false && !l.locked && l.type !== "background"
        )
        .map((l) => l.id);
      if (matching.length === 0) {
        matching = layers.filter((l) => !l.locked).map((l) => l.id);
      }
      return {
        selectedLayerIds: matching,
        selectedLayerId: matching[0] ?? null,
      };
    }),

  setHighlightedLayerId: (id) => set({ highlightedLayerId: id }),

  setZoom: (zoom) => set({ zoom: Math.max(0.2, Math.min(3, zoom)) }),

  addLayer: (layer) => {
    flushContinuous(get, set);
    const current = get().template;
    const id =
      layer.id ||
      `layer-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;
    const newLayer: Layer = {
      ...layer,
      id,
      visible: layer.visible !== false,
      opacity: layer.opacity ?? 1,
      x: layer.x ?? Math.max(20, Math.round(current.width / 2 - 120)),
      y: layer.y ?? Math.max(20, Math.round(current.height / 2 - 25)),
      width: layer.width ?? 200,
      height: layer.height ?? 50,
    };
    const layers = [...current.data.layers, newLayer];
    const sample_data = syncSampleDataWithLayers(layers, current.sample_data);
    set((state) => ({
      hasUnsavedChanges: true,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      selectedLayerId: newLayer.id,
      selectedLayerIds: [newLayer.id],
      template: {
        ...current,
        sample_data,
        data: { ...current.data, layers },
      },
    }));
  },

  updateLayers: (ids, updates) => {
    const idSet = new Set(ids);
    if (idSet.size === 0) return;

    if (actionSnapshot) {
      const current = get().template;
      const layers = current.data.layers.map((l: Layer) =>
        idSet.has(l.id) ? { ...l, ...updates } : l
      );
      set({
        hasUnsavedChanges: true,
        template: {
          ...current,
          data: { ...current.data, layers },
        },
      });
      return;
    }

    if (!continuousSnapshot) {
      continuousSnapshot = JSON.parse(JSON.stringify(get().template));
    }

    const current = get().template;
    const layers = current.data.layers.map((l: Layer) =>
      idSet.has(l.id) ? { ...l, ...updates } : l
    );
    const sample_data = syncSampleDataWithLayers(layers, current.sample_data);
    set({
      hasUnsavedChanges: true,
      template: {
        ...current,
        sample_data,
        data: { ...current.data, layers },
      },
    });

    if (continuousTimer) {
      clearTimeout(continuousTimer);
    }
    continuousTimer = setTimeout(() => {
      flushContinuous(get, set);
    }, 600);
  },

  updateLayer: (id, updates) => {
    // If an action (e.g. resize, drag) is currently active, update template transiently
    if (actionSnapshot) {
      const current = get().template;
      const targetLayer = current.data.layers.find((l: Layer) => l.id === id);
      const layers = current.data.layers.map((l: Layer) =>
        l.id === id ? { ...l, ...updates } : l
      );
      const data = {
        ...current.data,
        layers,
        ...(targetLayer?.type === "background" &&
        updates.border_radius !== undefined
          ? { border_radius: updates.border_radius }
          : {}),
      };
      set({
        hasUnsavedChanges: true,
        template: {
          ...current,
          data,
        },
      });
      return;
    }

    // Capture snapshot for continuous edits (typing, sliders, color picker)
    if (!continuousSnapshot) {
      continuousSnapshot = JSON.parse(JSON.stringify(get().template));
    }

    const current = get().template;
    const targetLayer = current.data.layers.find((l: Layer) => l.id === id);
    const layers = current.data.layers.map((l: Layer) =>
      l.id === id ? { ...l, ...updates } : l
    );
    const sample_data = syncSampleDataWithLayers(layers, current.sample_data);
    const data = {
      ...current.data,
      layers,
      ...(targetLayer?.type === "background" &&
      updates.border_radius !== undefined
        ? { border_radius: updates.border_radius }
        : {}),
    };

    set({
      hasUnsavedChanges: true,
      template: {
        ...current,
        sample_data,
        data,
      },
    });

    if (continuousTimer) {
      clearTimeout(continuousTimer);
    }
    continuousTimer = setTimeout(() => {
      flushContinuous(get, set);
    }, 600);
  },

  updateLayerTransient: (id, updates) => {
    const current = get().template;
    const targetLayer = current.data.layers.find((l: Layer) => l.id === id);
    const layers = current.data.layers.map((l: Layer) =>
      l.id === id ? { ...l, ...updates } : l
    );
    const data = {
      ...current.data,
      layers,
      ...(targetLayer?.type === "background" &&
      updates.border_radius !== undefined
        ? { border_radius: updates.border_radius }
        : {}),
    };
    set({
      hasUnsavedChanges: true,
      template: {
        ...current,
        data,
      },
    });
  },

  updateLayersTransient: (updatesMap) => {
    const current = get().template;
    const layers = current.data.layers.map((l: Layer) =>
      updatesMap[l.id] ? { ...l, ...updatesMap[l.id] } : l
    );
    set({
      hasUnsavedChanges: true,
      template: {
        ...current,
        data: { ...current.data, layers },
      },
    });
  },

  renameLayerId: (oldId, newId) => {
    if (!newId || oldId === newId) return;
    flushContinuous(get, set);
    const current = get().template;
    const existing = current.data.layers.find((l: Layer) => l.id === newId);
    if (existing) return; // Prevent duplicate IDs

    const layers = current.data.layers.map((l: Layer) => {
      if (l.id !== oldId) return l;
      const updated = { ...l, id: newId };
      if (updated.content === `{{${oldId}}}`) updated.content = `{{${newId}}}`;
      if (updated.image_url === `{{${oldId}}}`)
        updated.image_url = `{{${newId}}}`;
      if (updated.value === `{{${oldId}}}`) updated.value = `{{${newId}}}`;
      if (updated.label === `{{${oldId}}}`) updated.label = `{{${newId}}}`;
      return updated;
    });

    const baseSample = { ...(current.sample_data || {}) };
    if (baseSample[oldId] !== undefined) {
      baseSample[newId] = baseSample[oldId];
      delete baseSample[oldId];
    }
    const sample_data = syncSampleDataWithLayers(layers, baseSample);

    set((state) => ({
      hasUnsavedChanges: true,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      selectedLayerId:
        state.selectedLayerId === oldId ? newId : state.selectedLayerId,
      selectedLayerIds: state.selectedLayerIds.map((id) =>
        id === oldId ? newId : id
      ),
      template: {
        ...current,
        sample_data,
        data: { ...current.data, layers },
      },
    }));
  },

  commitLayerChange: () => {
    flushContinuous(get, set);
  },

  duplicateLayer: (id) => {
    flushContinuous(get, set);
    const current = get().template;
    const target = current.data.layers.find((l: Layer) => l.id === id);
    if (!target) return;
    const newId = `layer-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const cloned: Layer = {
      ...JSON.parse(JSON.stringify(target)),
      id: newId,
      name: `${target.name} (Copy)`,
      x: target.x + 20,
      y: target.y + 20,
    };
    const layers = [...current.data.layers, cloned];
    const sample_data = syncSampleDataWithLayers(layers, current.sample_data);
    set((state) => ({
      hasUnsavedChanges: true,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      selectedLayerId: newId,
      selectedLayerIds: [newId],
      template: {
        ...current,
        sample_data,
        data: { ...current.data, layers },
      },
    }));
  },

  duplicateLayers: (ids) => {
    const idSet = new Set(ids);
    if (idSet.size === 0) return;
    flushContinuous(get, set);
    const current = get().template;
    const targets = current.data.layers.filter((l: Layer) => idSet.has(l.id));
    if (targets.length === 0) return;

    const clonedLayers: Layer[] = targets.map((target: Layer, idx: number) => ({
      ...JSON.parse(JSON.stringify(target)),
      id: `layer-${Date.now().toString(36)}-${idx}-${Math.random()
        .toString(36)
        .slice(2, 6)}`,
      name: `${target.name} (Copy)`,
      x: target.x + 20,
      y: target.y + 20,
    }));
    const newIds = clonedLayers.map((l) => l.id);
    const layers = [...current.data.layers, ...clonedLayers];
    const sample_data = syncSampleDataWithLayers(layers, current.sample_data);
    set((state) => ({
      hasUnsavedChanges: true,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      selectedLayerId: newIds[0] ?? null,
      selectedLayerIds: newIds,
      template: {
        ...current,
        sample_data,
        data: { ...current.data, layers },
      },
    }));
  },

  alignLayers: (ids, mode) => {
    const idSet = new Set(ids);
    if (idSet.size < 2) return;
    flushContinuous(get, set);
    const current = get().template;
    const targets = current.data.layers.filter(
      (l: Layer) => idSet.has(l.id) && !l.locked
    );
    if (targets.length < 2) return;

    const minX = Math.min(...targets.map((l: Layer) => l.x));
    const minY = Math.min(...targets.map((l: Layer) => l.y));
    const maxX = Math.max(...targets.map((l: Layer) => l.x + l.width));
    const maxY = Math.max(...targets.map((l: Layer) => l.y + l.height));
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;

    const positions = new Map<string, { x?: number; y?: number }>();

    if (mode === "distribute-x" && targets.length >= 3) {
      const sorted = [...targets].sort((a, b) => a.x - b.x);
      const totalWidth = sorted.reduce((sum, l) => sum + l.width, 0);
      const span = maxX - minX;
      const gap = (span - totalWidth) / (sorted.length - 1);
      let cursor = minX;
      for (const l of sorted) {
        positions.set(l.id, { x: Math.round(cursor) });
        cursor += l.width + gap;
      }
    } else if (mode === "distribute-y" && targets.length >= 3) {
      const sorted = [...targets].sort((a, b) => a.y - b.y);
      const totalHeight = sorted.reduce((sum, l) => sum + l.height, 0);
      const span = maxY - minY;
      const gap = (span - totalHeight) / (sorted.length - 1);
      let cursor = minY;
      for (const l of sorted) {
        positions.set(l.id, { y: Math.round(cursor) });
        cursor += l.height + gap;
      }
    } else {
      for (const l of targets) {
        switch (mode) {
          case "left":
            positions.set(l.id, { x: Math.round(minX) });
            break;
          case "center-x":
            positions.set(l.id, { x: Math.round(centerX - l.width / 2) });
            break;
          case "right":
            positions.set(l.id, { x: Math.round(maxX - l.width) });
            break;
          case "top":
            positions.set(l.id, { y: Math.round(minY) });
            break;
          case "center-y":
            positions.set(l.id, { y: Math.round(centerY - l.height / 2) });
            break;
          case "bottom":
            positions.set(l.id, { y: Math.round(maxY - l.height) });
            break;
        }
      }
    }

    const layers = current.data.layers.map((l: Layer) => {
      const pos = positions.get(l.id);
      return pos ? { ...l, ...pos } : l;
    });

    set((state) => ({
      hasUnsavedChanges: true,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      template: {
        ...current,
        data: { ...current.data, layers },
      },
    }));
  },

  reorderLayer: (id, toIndex) => {
    flushContinuous(get, set);
    const current = get().template;
    const layers = [...current.data.layers];
    const fromIndex = layers.findIndex((l: Layer) => l.id === id);
    if (fromIndex === -1) return;
    const [moved] = layers.splice(fromIndex, 1);
    const targetIndex = Math.max(0, Math.min(layers.length, toIndex));
    layers.splice(targetIndex, 0, moved);
    set((state) => ({
      hasUnsavedChanges: true,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      template: {
        ...current,
        data: { ...current.data, layers },
      },
    }));
  },

  removeLayer: (id) => {
    flushContinuous(get, set);
    const current = get().template;
    const layers = current.data.layers.filter((l: Layer) => l.id !== id);
    const sample_data = syncSampleDataWithLayers(layers, current.sample_data);
    set((state) => {
      const nextIds = state.selectedLayerIds.filter((x) => x !== id);
      return {
        hasUnsavedChanges: true,
        history: {
          past: [...state.history.past.slice(-50), current],
          future: [],
        },
        selectedLayerId:
          state.selectedLayerId === id
            ? nextIds[0] ?? null
            : state.selectedLayerId,
        selectedLayerIds: nextIds,
        template: {
          ...current,
          sample_data,
          data: { ...current.data, layers },
        },
      };
    });
  },

  removeLayers: (ids) => {
    const idSet = new Set(ids);
    if (idSet.size === 0) return;
    flushContinuous(get, set);
    const current = get().template;
    const layers = current.data.layers.filter((l: Layer) => !idSet.has(l.id));
    if (layers.length === current.data.layers.length) return;
    const sample_data = syncSampleDataWithLayers(layers, current.sample_data);
    set((state) => {
      const nextIds = state.selectedLayerIds.filter((x) => !idSet.has(x));
      return {
        hasUnsavedChanges: true,
        history: {
          past: [...state.history.past.slice(-50), current],
          future: [],
        },
        selectedLayerId: nextIds[0] ?? null,
        selectedLayerIds: nextIds,
        template: {
          ...current,
          sample_data,
          data: { ...current.data, layers },
        },
      };
    });
  },

  reorderLayers: (fromIndex, toIndex) => {
    flushContinuous(get, set);
    const current = get().template;
    const layers = [...current.data.layers];
    const [moved] = layers.splice(fromIndex, 1);
    layers.splice(toIndex, 0, moved);
    set((state) => ({
      hasUnsavedChanges: true,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      template: {
        ...current,
        data: { ...current.data, layers },
      },
    }));
  },

  setSampleData: (sample_data) => {
    const current = get().template;
    set({
      hasUnsavedChanges: true,
      template: { ...current, sample_data },
    });
  },

  replaceAll: (template) => {
    if (continuousTimer) {
      clearTimeout(continuousTimer);
      continuousTimer = null;
    }
    continuousSnapshot = null;
    actionSnapshot = null;
    const layers = template.data?.layers || [];
    const sample_data = syncSampleDataWithLayers(
      layers,
      template.sample_data || {}
    );
    set({
      template: {
        ...template,
        format: normalizeImageFormat(template.format),
        sample_data,
      },
      selectedLayerId: layers[0]?.id ?? null,
      selectedLayerIds: layers[0]?.id ? [layers[0].id] : [],
      highlightedLayerId: null,
      history: { past: [], future: [] },
      hasUnsavedChanges: false,
    });
  },

  applyPreset: (preset) => {
    flushContinuous(get, set);
    const current = get().template;
    const data: ImageData = JSON.parse(JSON.stringify(preset.data));
    const layers = data.layers || [];
    const sample_data = syncSampleDataWithLayers(
      layers,
      JSON.parse(JSON.stringify(preset.sample_data || {}))
    );
    set((state) => ({
      hasUnsavedChanges: true,
      selectedLayerId: null,
      selectedLayerIds: [],
      highlightedLayerId: null,
      history: {
        past: [...state.history.past.slice(-50), current],
        future: [],
      },
      template: {
        ...current,
        width: preset.width,
        height: preset.height,
        format: normalizeImageFormat(preset.format || current.format),
        data,
        sample_data,
      },
    }));
  },

  undo: () => {
    flushContinuous(get, set);
    const { past, future } = get().history;
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    const newPast = past.slice(0, -1);
    const prevIds = new Set(previous.data.layers.map((l: Layer) => l.id));
    set((state) => {
      const nextIds = state.selectedLayerIds.filter((id) => prevIds.has(id));
      return {
        hasUnsavedChanges: true,
        selectedLayerIds: nextIds,
        selectedLayerId:
          state.selectedLayerId === "canvas"
            ? "canvas"
            : state.selectedLayerId && prevIds.has(state.selectedLayerId)
            ? state.selectedLayerId
            : nextIds[0] ?? null,
        template: previous,
        history: {
          past: newPast,
          future: [state.template, ...future],
        },
      };
    });
  },

  redo: () => {
    flushContinuous(get, set);
    const { past, future } = get().history;
    if (future.length === 0) return;
    const next = future[0];
    const newFuture = future.slice(1);
    const nextValidIds = new Set(next.data.layers.map((l: Layer) => l.id));
    set((state) => {
      const nextIds = state.selectedLayerIds.filter((id) =>
        nextValidIds.has(id)
      );
      return {
        hasUnsavedChanges: true,
        selectedLayerIds: nextIds,
        selectedLayerId:
          state.selectedLayerId === "canvas"
            ? "canvas"
            : state.selectedLayerId && nextValidIds.has(state.selectedLayerId)
            ? state.selectedLayerId
            : nextIds[0] ?? null,
        template: next,
        history: {
          past: [...past, state.template],
          future: newFuture,
        },
      };
    });
  },

  canUndo: () =>
    get().history.past.length > 0 ||
    continuousSnapshot !== null ||
    actionSnapshot !== null,
  canRedo: () => get().history.future.length > 0,
}));
