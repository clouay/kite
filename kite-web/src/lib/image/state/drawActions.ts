import { getBrushPreset } from "../drawBrushes";
import {
  denormalizeDrawStrokes,
  normalizeStrokesToLayerBox,
} from "../vectorPath";
import { ImageEditorState } from "./types";

type SetFn = (
  partial:
    | Partial<ImageEditorState>
    | ((state: ImageEditorState) => Partial<ImageEditorState>)
) => void;
type GetFn = () => ImageEditorState;

export function createDrawActions(
  set: SetFn,
  get: GetFn
): Pick<
  ImageEditorState,
  | "startDrawMode"
  | "updateDrawSession"
  | "setDrawDraftStrokes"
  | "pushDrawUndoSnapshot"
  | "undoDrawStroke"
  | "redoDrawStroke"
  | "clearDrawStrokes"
  | "setDrawPanning"
  | "toggleDrawPanning"
  | "commitDrawSession"
  | "stopDrawMode"
> {
  return {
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
  };
}
