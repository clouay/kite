import type React from "react";
import type { CanvasInteractionMode } from "@/lib/image/interactionMode";

export interface SnapGuide {
  orientation: "vertical" | "horizontal";
  position: number;
  label?: string;
}

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ImageCanvasApi {
  fitView: () => void;
}

export interface ImageCanvasProps {
  apiRef?: React.RefObject<ImageCanvasApi | null>;
  onLayerTap?: (id: string) => void;
  interactionMode?: CanvasInteractionMode;
  onInteractionModeChange?: (mode: CanvasInteractionMode) => void;
}

export interface MultiDragSnapshot {
  anchorId: string;
  anchorStartX: number;
  anchorStartY: number;
  selectedSet: Set<string>;
  initialPositions: Map<string, { x: number; y: number }>;
  bounds: BoundingBox;
}

export interface MarqueeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}
