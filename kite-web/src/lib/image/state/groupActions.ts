import { Layer, LayerGroup } from "@/lib/types/image.gen";
import {
  createGroupId,
  createLayerId,
  ensureLayerCapacity,
  flushContinuous,
  pruneGroups,
  syncSampleDataWithLayers,
} from "./helpers";
import { ImageEditorState } from "./types";

type SetFn = (
  partial:
    | Partial<ImageEditorState>
    | ((state: ImageEditorState) => Partial<ImageEditorState>)
) => void;
type GetFn = () => ImageEditorState;

export function createGroupActions(
  set: SetFn,
  get: GetFn
): Pick<
  ImageEditorState,
  | "groupLayers"
  | "ungroupLayers"
  | "renameGroup"
  | "toggleGroupCollapsed"
  | "selectGroup"
  | "duplicateGroup"
  | "removeGroup"
  | "reorderGroup"
> {
  return {
    groupLayers: (ids, name) => {
      const current = get().template;
      const existingSet = new Set(current.data.layers.map((l: Layer) => l.id));
      const selectedSet = new Set(ids.filter((id) => existingSet.has(id)));
      if (selectedSet.size < 2) return null;

      flushContinuous(get, set);
      const latest = get().template;
      const layers = latest.data.layers as Layer[];
      const existingGroups = latest.data.groups || [];

      const groupId = createGroupId();
      let nextNum = 1;
      for (const g of existingGroups) {
        const m = g.name?.match(/^Group (\d+)$/i);
        if (m) {
          nextNum = Math.max(nextNum, parseInt(m[1], 10) + 1);
        }
      }
      const groupName = name?.trim() || `Group ${nextNum}`;

      let highestIdx = -1;
      for (let i = 0; i < layers.length; i++) {
        if (selectedSet.has(layers[i].id)) highestIdx = i;
      }

      const unselectedBefore: Layer[] = [];
      const groupedMembers: Layer[] = [];
      const unselectedAfter: Layer[] = [];
      for (let i = 0; i < layers.length; i++) {
        const l = layers[i];
        if (selectedSet.has(l.id)) {
          groupedMembers.push({ ...l, group_id: groupId });
        } else if (i < highestIdx) {
          unselectedBefore.push(l);
        } else {
          unselectedAfter.push(l);
        }
      }

      const rawLayers = [
        ...unselectedBefore,
        ...groupedMembers,
        ...unselectedAfter,
      ];
      const rawGroups: LayerGroup[] = [
        ...existingGroups,
        { id: groupId, name: groupName, collapsed: false },
      ];
      const pruned = pruneGroups(rawLayers, rawGroups);
      const memberIds = groupedMembers.map((l) => l.id);

      set((state) => ({
        hasUnsavedChanges: true,
        history: {
          past: [...state.history.past.slice(-50), latest],
          future: [],
        },
        selectedLayerIds: memberIds,
        selectedLayerId: memberIds[0] ?? null,
        template: {
          ...latest,
          data: {
            ...latest.data,
            layers: pruned.layers,
            groups: pruned.groups,
          },
        },
      }));

      return groupId;
    },

    ungroupLayers: (target) => {
      const current = get().template;
      const layers = current.data.layers as Layer[];
      const existingGroups = current.data.groups || [];
      const targetGroupIds = new Set<string>();

      if (typeof target === "string") {
        if (target) targetGroupIds.add(target);
      } else {
        const idSet = new Set(target);
        for (const l of layers) {
          if (idSet.has(l.id) && l.group_id) {
            targetGroupIds.add(l.group_id);
          }
        }
      }

      if (targetGroupIds.size === 0) return;

      const hasMatching =
        existingGroups.some((g) => targetGroupIds.has(g.id)) ||
        layers.some((l) => l.group_id && targetGroupIds.has(l.group_id));
      if (!hasMatching) return;

      flushContinuous(get, set);
      const latest = get().template;
      const nextLayers = latest.data.layers.map((l: Layer) => {
        if (!l.group_id || !targetGroupIds.has(l.group_id)) return l;
        const { group_id: _removed, ...rest } = l;
        return rest as Layer;
      });
      const nextGroups = (latest.data.groups || []).filter(
        (g: LayerGroup) => !targetGroupIds.has(g.id)
      );

      set((state) => ({
        hasUnsavedChanges: true,
        history: {
          past: [...state.history.past.slice(-50), latest],
          future: [],
        },
        template: {
          ...latest,
          data: {
            ...latest.data,
            layers: nextLayers,
            groups: nextGroups,
          },
        },
      }));
    },

    renameGroup: (groupId, name) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      flushContinuous(get, set);
      const current = get().template;
      const existingGroups = current.data.groups || [];
      const target = existingGroups.find((g: LayerGroup) => g.id === groupId);
      if (!target || target.name === trimmed) return;

      const nextGroups = existingGroups.map((g: LayerGroup) =>
        g.id === groupId ? { ...g, name: trimmed } : g
      );
      set((state) => ({
        hasUnsavedChanges: true,
        history: {
          past: [...state.history.past.slice(-50), current],
          future: [],
        },
        template: {
          ...current,
          data: { ...current.data, groups: nextGroups },
        },
      }));
    },

    toggleGroupCollapsed: (groupId) => {
      const current = get().template;
      const existingGroups = current.data.groups || [];
      if (!existingGroups.some((g: LayerGroup) => g.id === groupId)) return;
      const nextGroups = existingGroups.map((g: LayerGroup) =>
        g.id === groupId ? { ...g, collapsed: !g.collapsed } : g
      );
      set({
        template: {
          ...current,
          data: { ...current.data, groups: nextGroups },
        },
      });
    },

    selectGroup: (groupId) =>
      set((state) => {
        const members = state.template.data.layers.filter(
          (l: Layer) => l.group_id === groupId
        );
        if (members.length === 0) return state;
        const unlocked = members.filter((l: Layer) => !l.locked);
        const picked = unlocked.length > 0 ? unlocked : members;
        const nextIds = picked.map((l: Layer) => l.id);
        return {
          selectedLayerIds: nextIds,
          selectedLayerId: nextIds[0] ?? null,
        };
      }),

    duplicateGroup: (groupId) => {
      flushContinuous(get, set);
      const current = get().template;
      const layers = current.data.layers as Layer[];
      const members = layers.filter((l: Layer) => l.group_id === groupId);
      if (members.length === 0) return;
      if (!ensureLayerCapacity(layers.length, members.length)) return;

      const origGroup = (current.data.groups || []).find(
        (g: LayerGroup) => g.id === groupId
      );
      const newGroupId = createGroupId();
      const clonedMembers: Layer[] = members.map((target, idx) => ({
        ...JSON.parse(JSON.stringify(target)),
        id: createLayerId(idx),
        name: `${target.name} (Copy)`,
        group_id: newGroupId,
        x: target.x + 20,
        y: target.y + 20,
      }));

      let lastIdx = -1;
      for (let i = 0; i < layers.length; i++) {
        if (layers[i].group_id === groupId) lastIdx = i;
      }

      const rawLayers = [...layers];
      rawLayers.splice(lastIdx + 1, 0, ...clonedMembers);
      const rawGroups: LayerGroup[] = [
        ...(current.data.groups || []),
        {
          id: newGroupId,
          name: `${origGroup?.name || "Group"} Copy`,
          collapsed: false,
        },
      ];
      const pruned = pruneGroups(rawLayers, rawGroups);
      const sample_data = syncSampleDataWithLayers(
        pruned.layers,
        current.sample_data
      );
      const newIds = clonedMembers.map((l) => l.id);

      set((state) => ({
        hasUnsavedChanges: true,
        history: {
          past: [...state.history.past.slice(-50), current],
          future: [],
        },
        selectedLayerIds: newIds,
        selectedLayerId: newIds[0] ?? null,
        template: {
          ...current,
          sample_data,
          data: {
            ...current.data,
            layers: pruned.layers,
            groups: pruned.groups,
          },
        },
      }));
    },

    removeGroup: (groupId) => {
      flushContinuous(get, set);
      const current = get().template;
      const removedSet = new Set(
        current.data.layers
          .filter((l: Layer) => l.group_id === groupId)
          .map((l: Layer) => l.id)
      );
      if (removedSet.size === 0) return;

      const remaining = current.data.layers.filter(
        (l: Layer) => l.group_id !== groupId
      );
      const pruned = pruneGroups(
        remaining,
        (current.data.groups || []).filter((g: LayerGroup) => g.id !== groupId)
      );
      const sample_data = syncSampleDataWithLayers(
        pruned.layers,
        current.sample_data
      );

      set((state) => {
        const nextIds = state.selectedLayerIds.filter(
          (id) => !removedSet.has(id)
        );
        return {
          hasUnsavedChanges: true,
          history: {
            past: [...state.history.past.slice(-50), current],
            future: [],
          },
          selectedLayerIds: nextIds,
          selectedLayerId: nextIds[0] ?? null,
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

    reorderGroup: (groupId, direction) => {
      flushContinuous(get, set);
      const current = get().template;
      const layers = current.data.layers as Layer[];
      const members = layers.filter((l: Layer) => l.group_id === groupId);
      if (members.length === 0) return;

      const firstIdx = layers.findIndex((l: Layer) => l.group_id === groupId);
      let othersBeforeCount = 0;
      for (let i = 0; i < firstIdx; i++) {
        if (layers[i].group_id !== groupId) othersBeforeCount++;
      }
      const others = layers.filter((l: Layer) => l.group_id !== groupId);

      let insertAt = othersBeforeCount;
      switch (direction) {
        case "front":
          insertAt = others.length;
          break;
        case "back":
          insertAt = 0;
          break;
        case "forward":
          insertAt = Math.min(others.length, othersBeforeCount + 1);
          break;
        case "backward":
          insertAt = Math.max(0, othersBeforeCount - 1);
          break;
      }

      const nextLayers = [...others];
      nextLayers.splice(insertAt, 0, ...members);

      set((state) => ({
        hasUnsavedChanges: true,
        history: {
          past: [...state.history.past.slice(-50), current],
          future: [],
        },
        template: {
          ...current,
          data: { ...current.data, layers: nextLayers },
        },
      }));
    },
  };
}
