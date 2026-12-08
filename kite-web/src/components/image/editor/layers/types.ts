import React from "react";
import { LucideIcon } from "lucide-react";
import { Layer } from "@/lib/types/image.gen";

export interface LayerVisual {
  icon: LucideIcon;
  color: string;
}

export interface LayerMeta {
  title: string;
  description: string;
  docsPage: string;
}

export interface AddLayerPreset {
  id: string;
  section: "Core Elements" | "Components & Dynamic" | "Shapes & Containers";
  title: string;
  description: string;
  icon: LucideIcon;
  color: string;
  create: (ctx: {
    x: number;
    y: number;
    canvasWidth: number;
    canvasHeight: number;
  }) => Partial<Layer> & { type: Layer["type"]; name: string };
}

export interface LayerRenderProps {
  layer: Layer;
  sampleData: Record<string, any>;
  layers: Layer[];
  canvasRadius: number;
  resolveColor: (colorVal?: string, defaultVal?: string) => string;
  isEditingText: boolean;
  setIsEditingText: (v: boolean) => void;
  draftText: string;
  setDraftText: (v: string) => void;
  onUpdateLayer: (id: string, data: Partial<Layer>) => void;
}

export interface LayerInspectorProps {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
  sampleData: Record<string, any>;
}

export interface LayerDefinition {
  type: Layer["type"];
  meta: LayerMeta;
  defaultFieldName: string;
  getVisual: (shapeType?: string) => LayerVisual;
  getSubtitle: (layer: Layer) => string | null;
  presets: AddLayerPreset[];
  CanvasComponent: React.ComponentType<LayerRenderProps>;
  SettingsComponent: React.ComponentType<LayerInspectorProps>;
  AdvancedSettingsComponent?: React.ComponentType<LayerInspectorProps>;
}
