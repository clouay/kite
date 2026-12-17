import { Node } from "@xyflow/react";
import { resolvePreviewSampleData } from "@/lib/image/state";
import { snapToStep } from "@/lib/state/editorSettings";
import { Layer } from "@/lib/types/image.gen";
import { ImageTemplate } from "@/lib/types/wire.gen";
import { BoundingBox, SnapGuide } from "./types";

export function getCanvasClipPath(
  layer: Layer,
  canvasWidth: number,
  canvasHeight: number,
  canvasRadius: number = 0
): string | undefined {
  const w = layer.width;
  const h = layer.height;
  const x = layer.x;
  const y = layer.y;

  const rot = layer.rotation || 0;
  // If layer is completely outside the canvas bounds
  if (
    !rot &&
    (x + w <= 0 || x >= canvasWidth || y + h <= 0 || y >= canvasHeight)
  ) {
    return "inset(100%)";
  }

  const topInset = -y;
  const rightInset = x + w - canvasWidth;
  const bottomInset = y + h - canvasHeight;
  const leftInset = -x;

  // If unrotated and completely inside with 0 radius, no clipping needed
  if (
    !rot &&
    canvasRadius <= 0 &&
    topInset <= 0 &&
    rightInset <= 0 &&
    bottomInset <= 0 &&
    leftInset <= 0
  ) {
    return undefined;
  }

  // If rotated, check if the bounding circle is fully within canvas with 0 radius
  if (rot && canvasRadius <= 0) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.hypot(w, h) / 2;
    if (
      cx - r >= 0 &&
      cx + r <= canvasWidth &&
      cy - r >= 0 &&
      cy + r <= canvasHeight
    ) {
      return undefined;
    }
  }

  const roundPart =
    canvasRadius > 0 ? ` round ${Math.round(canvasRadius)}px` : "";
  return `inset(${Math.round(topInset)}px ${Math.round(
    rightInset
  )}px ${Math.round(bottomInset)}px ${Math.round(leftInset)}px${roundPart})`;
}

export function computeSnapAdjustment({
  box,
  templateWidth,
  templateHeight,
  layers,
  excludedIds,
  smartGuides,
  snapDistance,
  snapToGrid,
  gridSnapSize,
}: {
  box: BoundingBox;
  templateWidth: number;
  templateHeight: number;
  layers: Layer[];
  excludedIds: Set<string>;
  smartGuides: boolean;
  snapDistance: number;
  snapToGrid: boolean;
  gridSnapSize: number;
}): { adjustX: number; adjustY: number; guides: SnapGuide[] } {
  let targetX = box.x;
  let targetY = box.y;
  const w = box.width || 100;
  const h = box.height || 50;
  const threshold = Math.max(1, Math.min(32, snapDistance || 6));
  const guides: SnapGuide[] = [];

  if (smartGuides) {
    const vCandidates: number[] = [
      0,
      Math.round(templateWidth / 2),
      templateWidth,
    ];
    const hCandidates: number[] = [
      0,
      Math.round(templateHeight / 2),
      templateHeight,
    ];

    for (const other of layers) {
      if (excludedIds.has(other.id) || other.visible === false) {
        continue;
      }
      vCandidates.push(
        other.x,
        Math.round(other.x + other.width / 2),
        other.x + other.width
      );
      hCandidates.push(
        other.y,
        Math.round(other.y + other.height / 2),
        other.y + other.height
      );
    }

    for (const candX of vCandidates) {
      if (Math.abs(targetX - candX) <= threshold) {
        targetX = candX;
        guides.push({ orientation: "vertical", position: candX });
        break;
      }
      if (Math.abs(targetX + w / 2 - candX) <= threshold) {
        targetX = Math.round(candX - w / 2);
        guides.push({ orientation: "vertical", position: candX });
        break;
      }
      if (Math.abs(targetX + w - candX) <= threshold) {
        targetX = candX - w;
        guides.push({ orientation: "vertical", position: candX });
        break;
      }
    }

    for (const candY of hCandidates) {
      if (Math.abs(targetY - candY) <= threshold) {
        targetY = candY;
        guides.push({ orientation: "horizontal", position: candY });
        break;
      }
      if (Math.abs(targetY + h / 2 - candY) <= threshold) {
        targetY = Math.round(candY - h / 2);
        guides.push({ orientation: "horizontal", position: candY });
        break;
      }
      if (Math.abs(targetY + h - candY) <= threshold) {
        targetY = candY - h;
        guides.push({ orientation: "horizontal", position: candY });
        break;
      }
    }
  }

  if (snapToGrid) {
    const gridStep = Math.max(1, gridSnapSize || 18);
    targetX = snapToStep(targetX, gridStep);
    targetY = snapToStep(targetY, gridStep);
  }

  return {
    adjustX: targetX - box.x,
    adjustY: targetY - box.y,
    guides,
  };
}

export function buildNodes(
  template: ImageTemplate,
  selectedLayerId: string | null,
  selectedLayerIds: string[],
  resolvedSampleData?: Record<string, unknown>
): Node[] {
  const sampleData =
    resolvedSampleData ??
    resolvePreviewSampleData(template.data?.layers || [], template.sample_data);
  const selectedSet = new Set(selectedLayerIds);
  const canvasRadius = template.data?.border_radius ?? 0;

  const artboardNode: Node = {
    id: "artboard",
    type: "artboard",
    position: { x: 0, y: 0 },
    width: template.width,
    height: template.height,
    style: {
      width: `${template.width}px`,
      height: `${template.height}px`,
      borderRadius: `${canvasRadius}px`,
    },
    data: {
      width: template.width,
      height: template.height,
      borderRadius: canvasRadius,
      selected: selectedLayerId === "canvas",
    },
    draggable: false,
    selectable: false,
    deletable: false,
    zIndex: 0,
  };

  const layerNodes: Node[] = template.data.layers
    .filter((l: Layer) => l.visible !== false)
    .map((layer: Layer, index: number) => {
      const isSelected =
        selectedSet.has(layer.id) || selectedLayerId === layer.id;
      return {
        id: layer.id,
        type: "layer",
        position: { x: layer.x, y: layer.y },
        width: layer.width,
        height: layer.height,
        style: {
          width: `${layer.width}px`,
          height: `${layer.height}px`,
          zIndex: index + 10,
        },
        selected: isSelected,
        draggable: !layer.locked && (layer.type !== "background" || isSelected),
        selectable: !layer.locked,
        deletable: true,
        zIndex: index + 10,
        data: {
          layer,
          sampleData,
        },
      };
    });

  return [artboardNode, ...layerNodes];
}
