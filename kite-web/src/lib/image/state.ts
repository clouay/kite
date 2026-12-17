import { create } from "zustand";
import {
  DEFAULT_PLACEHOLDER_PHOTO,
  resolvePreviewSampleData,
} from "./placeholders";
import { createDrawActions } from "./state/drawActions";
import { createGroupActions } from "./state/groupActions";
import {
  defaultTemplate,
  extractPlaceholdersFromLayers,
  hasUnsavedDrawChanges,
  initialDrawSession,
  mergeActiveDrawIntoData,
  normalizeImageFormat,
  syncSampleDataWithLayers,
} from "./state/helpers";
import { createLayerActions } from "./state/layerActions";
import { createTemplateActions } from "./state/templateActions";
import {
  DrawSession,
  ImageEditorState,
  LayerAlignMode,
  PlaceholderMeta,
} from "./state/types";

export {
  DEFAULT_PLACEHOLDER_PHOTO,
  extractPlaceholdersFromLayers,
  hasUnsavedDrawChanges,
  mergeActiveDrawIntoData,
  normalizeImageFormat,
  resolvePreviewSampleData,
  syncSampleDataWithLayers,
};
export type { DrawSession, ImageEditorState, LayerAlignMode, PlaceholderMeta };

export const useImageEditorStore = create<ImageEditorState>((set, get) => ({
  template: defaultTemplate,
  selectedLayerId: null,
  selectedLayerIds: [],
  highlightedLayerId: null,
  clipboardLayers: [],
  zoom: 1,
  drawSession: initialDrawSession,
  history: {
    past: [],
    future: [],
  },
  hasUnsavedChanges: false,
  ...createDrawActions(set, get),
  ...createLayerActions(set, get),
  ...createGroupActions(set, get),
  ...createTemplateActions(set, get),
}));
