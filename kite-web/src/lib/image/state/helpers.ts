import { toast } from "sonner";
import { ImageTemplate } from "@/lib/types/wire.gen";
import { ImageData, Layer, LayerGroup, MaxLayers } from "@/lib/types/image.gen";
import { getBrushPreset } from "../drawBrushes";
import {
  DEFAULT_PLACEHOLDER_PHOTO,
  extractTemplateInputs,
} from "../placeholders";
import { normalizeStrokesToLayerBox } from "../vectorPath";
import { DrawSession, ImageEditorState, PlaceholderMeta } from "./types";

export const initialDrawSession: DrawSession = {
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
};

export const defaultTemplate: ImageTemplate = {
  id: "",
  app_id: "",
  name: "New Image Template",
  description: null,
  creator_user_id: null,
  bundle_install_id: null,
  width: 800,
  height: 400,
  format: "png",
  data: {
    layers: [],
  },
  sample_data: {},
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  version: "",
};

let continuousTimer: ReturnType<typeof setTimeout> | null = null;
let continuousSnapshot: ImageTemplate | null = null;
let actionSnapshot: ImageTemplate | null = null;

export function flushContinuous(get: () => ImageEditorState, set: any) {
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

export function startActionSnapshot(get: () => ImageEditorState, set: any) {
  flushContinuous(get, set);
  if (!actionSnapshot) {
    actionSnapshot = JSON.parse(JSON.stringify(get().template));
  }
}

export function endActionSnapshot(get: () => ImageEditorState, set: any) {
  if (continuousTimer) {
    clearTimeout(continuousTimer);
    continuousTimer = null;
  }
  if (actionSnapshot) {
    const snap = actionSnapshot;
    actionSnapshot = null;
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

export function resetSnapshotState() {
  if (continuousTimer) {
    clearTimeout(continuousTimer);
    continuousTimer = null;
  }
  continuousSnapshot = null;
  actionSnapshot = null;
}

export function isActionActive(): boolean {
  return actionSnapshot !== null;
}

export function hasPendingSnapshots(): boolean {
  return continuousSnapshot !== null || actionSnapshot !== null;
}

export function scheduleContinuousFlush(get: () => ImageEditorState, set: any) {
  if (!continuousSnapshot) {
    continuousSnapshot = JSON.parse(JSON.stringify(get().template));
  }
  if (continuousTimer) {
    clearTimeout(continuousTimer);
  }
  continuousTimer = setTimeout(() => {
    flushContinuous(get, set);
  }, 600);
}

export function ensureLayerCapacity(
  currentCount: number,
  addCount: number
): boolean {
  if (currentCount + addCount > MaxLayers) {
    toast.error(`Maximum of ${MaxLayers} layers reached.`);
    return false;
  }
  return true;
}

export function createLayerId(index?: number): string {
  const rand = Math.random().toString(36).slice(2, 6);
  const ts = Date.now().toString(36);
  return index !== undefined
    ? `layer-${ts}-${index}-${rand}`
    : `layer-${ts}-${rand}`;
}

export function createGroupId(): string {
  return `group-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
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

export function normalizeImageFormat(format?: string): "png" | "jpeg" {
  const f = (format || "").trim().toLowerCase();
  return f === "jpg" || f === "jpeg" ? "jpeg" : "png";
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

export function pruneGroups(
  layers: Layer[],
  groups: LayerGroup[] = []
): { layers: Layer[]; groups: LayerGroup[] } {
  const groupMap = new Map<string, LayerGroup>();
  for (const g of groups || []) {
    if (g && g.id) groupMap.set(g.id, g);
  }
  const counts = new Map<string, number>();
  for (const l of layers) {
    if (l.group_id && groupMap.has(l.group_id)) {
      counts.set(l.group_id, (counts.get(l.group_id) || 0) + 1);
    }
  }
  const validGroupIds = new Set<string>();
  for (const [gid, count] of counts.entries()) {
    if (count >= 2) validGroupIds.add(gid);
  }
  const prunedLayers = layers.map((l) => {
    if (!l.group_id || validGroupIds.has(l.group_id)) return l;
    const { group_id: _removed, ...rest } = l;
    return rest as Layer;
  });
  const prunedGroups = (groups || []).filter((g) => validGroupIds.has(g.id));
  return { layers: prunedLayers, groups: prunedGroups };
}

function setNestedSampleValue(
  target: Record<string, any>,
  key: string,
  value: any
): void {
  const parts = key.split(".");
  if (parts.length === 1) {
    target[key] = value;
    return;
  }
  let cur: any = target;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof cur[parts[i]] !== "object" || cur[parts[i]] === null) {
      cur[parts[i]] = {};
    }
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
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

    if (existingVal === undefined || existingVal === null) {
      continue;
    }

    if (typeof existingVal === "string") {
      const trimmed = existingVal.trim();
      if (trimmed === "" || trimmed.startsWith("Sample ")) {
        continue;
      }
      if (meta.isImage) {
        if (
          trimmed === DEFAULT_PLACEHOLDER_PHOTO ||
          trimmed === "/icons/icon-maskable-512x512.png" ||
          (!trimmed.startsWith("http://") &&
            !trimmed.startsWith("https://") &&
            !trimmed.startsWith("data:") &&
            !trimmed.startsWith("blob:") &&
            !trimmed.startsWith("/"))
        ) {
          continue;
        }
      }
    }

    if (
      (typeof existingVal === "string" ||
        typeof existingVal === "number" ||
        typeof existingVal === "boolean") &&
      existingVal === meta.fallbackValue
    ) {
      continue;
    }

    if (meta.isNumeric && typeof existingVal === "string") {
      const parsed = Number(existingVal);
      if (isNaN(parsed)) continue;
      if (parsed === meta.fallbackValue) continue;
      setNestedSampleValue(nextData, key, parsed);
      continue;
    }

    setNestedSampleValue(nextData, key, existingVal);
  }

  return nextData;
}
