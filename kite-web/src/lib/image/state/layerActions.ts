import { Layer, LayerGroup } from "@/lib/types/image.gen";
import {
  createGroupId,
  createLayerId,
  endActionSnapshot,
  ensureLayerCapacity,
  flushContinuous,
  isActionActive,
  pruneGroups,
  scheduleContinuousFlush,
  startActionSnapshot,
  syncSampleDataWithLayers,
} from "./helpers";
import { ImageEditorState } from "./types";

type SetFn = (
  partial:
    | Partial<ImageEditorState>
    | ((state: ImageEditorState) => Partial<ImageEditorState>)
) => void;
type GetFn = () => ImageEditorState;

export function createLayerActions(
  set: SetFn,
  get: GetFn
): Pick<
  ImageEditorState,
  | "beginAction"
  | "endAction"
  | "addLayer"
  | "updateLayers"
  | "updateLayer"
  | "updateLayerTransient"
  | "updateLayersTransient"
  | "renameLayerId"
  | "commitLayerChange"
  | "duplicateLayer"
  | "duplicateLayers"
  | "copyLayers"
  | "pasteLayers"
  | "alignLayers"
  | "reorderLayer"
  | "removeLayer"
  | "removeLayers"
  | "reorderLayers"
> {
  return {
    beginAction: () => startActionSnapshot(get, set),
    endAction: () => endActionSnapshot(get, set),

    addLayer: (layer) => {
      flushContinuous(get, set);
      const current = get().template;
      if (!ensureLayerCapacity(current.data.layers.length, 1)) return;

      const id = layer.id || createLayerId();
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

      if (isActionActive()) {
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

      scheduleContinuousFlush(get, set);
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
    },

    updateLayer: (id, updates) => {
      if (isActionActive()) {
        const current = get().template;
        const layers = current.data.layers.map((l: Layer) =>
          l.id === id ? { ...l, ...updates } : l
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

      scheduleContinuousFlush(get, set);
      const current = get().template;
      const layers = current.data.layers.map((l: Layer) =>
        l.id === id ? { ...l, ...updates } : l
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
    },

    updateLayerTransient: (id, updates) => {
      const current = get().template;
      const layers = current.data.layers.map((l: Layer) =>
        l.id === id ? { ...l, ...updates } : l
      );
      set({
        hasUnsavedChanges: true,
        template: {
          ...current,
          data: { ...current.data, layers },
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
      if (current.data.layers.some((l: Layer) => l.id === newId)) return;

      const layers = current.data.layers.map((l: Layer) => {
        if (l.id !== oldId) return l;
        const updated = { ...l, id: newId };
        if (updated.content === `{{${oldId}}}`)
          updated.content = `{{${newId}}}`;
        if (updated.image_url === `{{${oldId}}}`) {
          updated.image_url = `{{${newId}}}`;
        }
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
      if (!ensureLayerCapacity(current.data.layers.length, 1)) return;

      const newId = createLayerId();
      const cloneRaw = JSON.parse(JSON.stringify(target)) as Layer;
      delete cloneRaw.group_id;
      const cloned: Layer = {
        ...cloneRaw,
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
      if (!ensureLayerCapacity(current.data.layers.length, targets.length)) {
        return;
      }

      const groupIdsInTargets = Array.from(
        new Set(targets.map((l: Layer) => l.group_id).filter(Boolean))
      ) as string[];
      let clonedGroup: LayerGroup | null = null;
      if (groupIdsInTargets.length === 1) {
        const gid = groupIdsInTargets[0];
        const allGroupMembers = current.data.layers.filter(
          (l: Layer) => l.group_id === gid
        );
        if (allGroupMembers.length === targets.length && targets.length >= 2) {
          const origGroup = (current.data.groups || []).find(
            (g: LayerGroup) => g.id === gid
          );
          clonedGroup = {
            id: createGroupId(),
            name: `${origGroup?.name || "Group"} Copy`,
            collapsed: false,
          };
        }
      }

      const clonedLayers: Layer[] = targets.map(
        (target: Layer, idx: number) => {
          const cloneRaw = JSON.parse(JSON.stringify(target)) as Layer;
          if (clonedGroup) {
            cloneRaw.group_id = clonedGroup.id;
          } else {
            delete cloneRaw.group_id;
          }
          return {
            ...cloneRaw,
            id: createLayerId(idx),
            name: `${target.name} (Copy)`,
            x: target.x + 20,
            y: target.y + 20,
          };
        }
      );
      const newIds = clonedLayers.map((l) => l.id);
      const layers = [...current.data.layers, ...clonedLayers];
      const groups = clonedGroup
        ? [...(current.data.groups || []), clonedGroup]
        : current.data.groups;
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
          data: {
            ...current.data,
            ...(groups ? { groups } : {}),
            layers,
          },
        },
      }));
    },

    copyLayers: (ids) => {
      const idSet = new Set(ids);
      if (idSet.size === 0) return;
      const current = get().template;
      const targets = current.data.layers.filter((l: Layer) => idSet.has(l.id));
      if (targets.length === 0) return;
      set({
        clipboardLayers: JSON.parse(JSON.stringify(targets)) as Layer[],
      });
    },

    pasteLayers: () => {
      const { clipboardLayers } = get();
      if (clipboardLayers.length === 0) return;
      flushContinuous(get, set);
      const current = get().template;
      if (
        !ensureLayerCapacity(current.data.layers.length, clipboardLayers.length)
      ) {
        return;
      }

      const clonedLayers: Layer[] = clipboardLayers.map(
        (target: Layer, idx: number) => {
          const cloneRaw = JSON.parse(JSON.stringify(target)) as Layer;
          delete cloneRaw.group_id;
          return {
            ...cloneRaw,
            id: createLayerId(idx),
            name: `${target.name} (Copy)`,
            x: target.x + 20,
            y: target.y + 20,
          };
        }
      );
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
      const target = current.data.layers.find((l: Layer) => l.id === id);
      if (!target || target.locked) return;
      const remaining = current.data.layers.filter((l: Layer) => l.id !== id);
      const pruned = pruneGroups(remaining, current.data.groups);
      const sample_data = syncSampleDataWithLayers(
        pruned.layers,
        current.sample_data
      );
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
            data: {
              ...current.data,
              layers: pruned.layers,
              groups: pruned.groups,
            },
          },
        };
      });
    },

    removeLayers: (ids) => {
      const idSet = new Set(ids);
      if (idSet.size === 0) return;
      flushContinuous(get, set);
      const current = get().template;
      const removableIds = new Set(
        current.data.layers
          .filter((l: Layer) => idSet.has(l.id) && !l.locked)
          .map((l: Layer) => l.id)
      );
      if (removableIds.size === 0) return;
      const remaining = current.data.layers.filter(
        (l: Layer) => !removableIds.has(l.id)
      );
      if (remaining.length === current.data.layers.length) return;
      const pruned = pruneGroups(remaining, current.data.groups);
      const sample_data = syncSampleDataWithLayers(
        pruned.layers,
        current.sample_data
      );
      set((state) => {
        const nextIds = state.selectedLayerIds.filter(
          (x) => !removableIds.has(x)
        );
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
            data: {
              ...current.data,
              layers: pruned.layers,
              groups: pruned.groups,
            },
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
  };
}
