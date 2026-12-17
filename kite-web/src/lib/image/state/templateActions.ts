import { ImageData, Layer } from "@/lib/types/image.gen";
import {
  IMAGE_DEFAULT_MAX_ZOOM,
  IMAGE_DEFAULT_MIN_ZOOM,
} from "../viewportGesture";
import {
  flushContinuous,
  hasPendingSnapshots,
  isActionActive,
  normalizeImageFormat,
  resetSnapshotState,
  scheduleContinuousFlush,
  syncSampleDataWithLayers,
} from "./helpers";
import { ImageEditorState } from "./types";

type SetFn = (
  partial:
    | Partial<ImageEditorState>
    | ((state: ImageEditorState) => Partial<ImageEditorState>)
) => void;
type GetFn = () => ImageEditorState;

export function createTemplateActions(
  set: SetFn,
  get: GetFn
): Pick<
  ImageEditorState,
  | "setHasUnsavedChanges"
  | "setName"
  | "setDescription"
  | "setDimensions"
  | "setCanvasBorderRadius"
  | "setFormat"
  | "setSelectedLayerId"
  | "setSelectedLayerIds"
  | "toggleLayerSelection"
  | "selectLayerRange"
  | "selectAllLayers"
  | "setHighlightedLayerId"
  | "setZoom"
  | "setSampleData"
  | "setTemplateVersion"
  | "replaceAll"
  | "applyVersionContent"
  | "applyPreset"
  | "undo"
  | "redo"
  | "canUndo"
  | "canRedo"
> {
  return {
    setHasUnsavedChanges: (hasUnsavedChanges) => set({ hasUnsavedChanges }),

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
      set((state) => ({
        hasUnsavedChanges: true,
        history: {
          past: [...state.history.past.slice(-50), current],
          future: [],
        },
        template: { ...current, width: clampedW, height: clampedH },
      }));
    },

    setCanvasBorderRadius: (borderRadius) => {
      const r = Math.max(0, borderRadius);
      if (isActionActive()) {
        const current = get().template;
        set({
          hasUnsavedChanges: true,
          template: {
            ...current,
            data: { ...current.data, border_radius: r },
          },
        });
        return;
      }

      scheduleContinuousFlush(get, set);
      const current = get().template;
      set({
        hasUnsavedChanges: true,
        template: {
          ...current,
          data: { ...current.data, border_radius: r },
        },
      });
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
        template: { ...current, format: normalizeImageFormat(format) },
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
        const matching = layers
          .filter((l) => l.visible !== false && !l.locked)
          .map((l) => l.id);
        return {
          selectedLayerIds: matching,
          selectedLayerId: matching[0] ?? null,
        };
      }),

    setHighlightedLayerId: (highlightedLayerId) => set({ highlightedLayerId }),

    setZoom: (zoom) =>
      set({
        zoom: Math.max(
          IMAGE_DEFAULT_MIN_ZOOM,
          Math.min(IMAGE_DEFAULT_MAX_ZOOM, zoom)
        ),
      }),

    setSampleData: (sample_data) => {
      const current = get().template;
      set({
        hasUnsavedChanges: true,
        template: { ...current, sample_data },
      });
    },

    setTemplateVersion: (version) =>
      set((state) => ({
        template: { ...state.template, version },
      })),

    replaceAll: (template) => {
      resetSnapshotState();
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

    applyVersionContent: (content) => {
      flushContinuous(get, set);
      const current = get().template;
      const rawData: ImageData = content.data
        ? JSON.parse(JSON.stringify(content.data))
        : JSON.parse(JSON.stringify(current.data || { layers: [] }));
      const layers = rawData.layers || [];
      const rawSample = content.sample_data
        ? JSON.parse(JSON.stringify(content.sample_data))
        : {};
      const sample_data = syncSampleDataWithLayers(layers, rawSample);
      const width =
        typeof content.width === "number" && content.width > 0
          ? Math.min(2560, Math.max(16, Math.round(content.width)))
          : current.width;
      const height =
        typeof content.height === "number" && content.height > 0
          ? Math.min(2560, Math.max(16, Math.round(content.height)))
          : current.height;
      const format = normalizeImageFormat(content.format ?? current.format);

      set((state) => ({
        hasUnsavedChanges: true,
        drawSession: {
          ...state.drawSession,
          active: false,
          targetLayerId: null,
          draftStrokes: [],
          undoStack: [],
          redoStack: [],
          isPanning: false,
        },
        history: {
          past: [...state.history.past.slice(-50), current],
          future: [],
        },
        selectedLayerId: layers[0]?.id ?? null,
        selectedLayerIds: layers[0]?.id ? [layers[0].id] : [],
        highlightedLayerId: null,
        template: {
          ...current,
          width,
          height,
          format,
          data: rawData,
          sample_data,
        },
      }));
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

    canUndo: () => get().history.past.length > 0 || hasPendingSnapshots(),
    canRedo: () => get().history.future.length > 0,
  };
}
