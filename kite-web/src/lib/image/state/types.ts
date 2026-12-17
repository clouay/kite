import { ImageTemplate } from "@/lib/types/wire.gen";
import { ImageData, Layer } from "@/lib/types/image.gen";
import { DrawBrushType } from "../drawBrushes";
import { StrokeInput } from "../vectorPath";

export interface HistoryState {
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

export interface PlaceholderMeta {
  key: string;
  isImage: boolean;
  isNumeric: boolean;
  isMax: boolean;
  fallbackValue: any;
}

export interface ImageEditorState {
  template: ImageTemplate;
  selectedLayerId: string | null;
  selectedLayerIds: string[];
  highlightedLayerId: string | null;
  clipboardLayers: Layer[];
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
  copyLayers: (ids: string[]) => void;
  pasteLayers: () => void;
  alignLayers: (ids: string[], mode: LayerAlignMode) => void;
  reorderLayer: (id: string, toIndex: number) => void;
  reorderLayers: (fromIndex: number, toIndex: number) => void;
  groupLayers: (ids: string[], name?: string) => string | null;
  ungroupLayers: (target: string | string[]) => void;
  renameGroup: (groupId: string, name: string) => void;
  toggleGroupCollapsed: (groupId: string) => void;
  selectGroup: (groupId: string) => void;
  duplicateGroup: (groupId: string) => void;
  removeGroup: (groupId: string) => void;
  reorderGroup: (
    groupId: string,
    direction: "forward" | "backward" | "front" | "back"
  ) => void;

  setSampleData: (sampleData: Record<string, any>) => void;
  setTemplateVersion: (version: string) => void;
  replaceAll: (template: ImageTemplate) => void;
  applyVersionContent: (content: {
    width?: number;
    height?: number;
    format?: string;
    data?: ImageData;
    sample_data?: Record<string, any>;
  }) => void;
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
