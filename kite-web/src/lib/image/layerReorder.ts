export interface LayerRowRect {
  id: string;
  visualIndex: number;
  top: number;
  height: number;
}

export interface LayerDropResult {
  visualIndex: number;
  position: "top" | "bottom";
  targetSlot: number;
  newTargetDataIndex: number;
}

/**
 * Translates a visual insertion slot (0 = top of reversed list, totalCount = bottom)
 * into the target array index for `reorderLayer(draggedId, newIndex)`.
 * Returns null if the drop is invalid or a no-op.
 */
export function computeNewLayerDataIndex(
  fromVisIdx: number,
  targetSlot: number,
  totalCount: number
): number | null {
  if (
    fromVisIdx < 0 ||
    totalCount <= 1 ||
    targetSlot < 0 ||
    targetSlot > totalCount ||
    targetSlot === fromVisIdx ||
    targetSlot === fromVisIdx + 1
  ) {
    return null;
  }

  const totalRemaining = totalCount - 1;
  const effectiveSlot = targetSlot > fromVisIdx ? targetSlot - 1 : targetSlot;
  return Math.max(0, Math.min(totalRemaining, totalRemaining - effectiveSlot));
}

/**
 * Resolves the active visual drop indicator and target data index for a pointer
 * Y coordinate over rendered layer rows.
 */
export function computeLayerDropTarget(
  pointerY: number,
  rowRects: LayerRowRect[],
  draggedId: string,
  fromVisIdx: number,
  totalCount: number
): LayerDropResult | null {
  if (rowRects.length === 0 || fromVisIdx < 0) return null;

  const sorted = [...rowRects].sort((a, b) => a.top - b.top);
  const first = sorted[0];
  const last = sorted[sorted.length - 1];

  let chosenRow: LayerRowRect;
  let position: "top" | "bottom";

  if (pointerY <= first.top) {
    chosenRow = first;
    position = "top";
  } else if (pointerY >= last.top + last.height) {
    chosenRow = last;
    position = "bottom";
  } else {
    let hit = sorted.find(
      (r) => pointerY >= r.top && pointerY <= r.top + r.height
    );
    if (!hit) {
      let bestDist = Infinity;
      for (const r of sorted) {
        const dist = Math.abs(pointerY - (r.top + r.height / 2));
        if (dist < bestDist) {
          bestDist = dist;
          hit = r;
        }
      }
    }
    chosenRow = hit ?? first;
    position =
      pointerY < chosenRow.top + chosenRow.height / 2 ? "top" : "bottom";
  }

  if (chosenRow.id === draggedId) return null;

  const targetSlot =
    position === "top" ? chosenRow.visualIndex : chosenRow.visualIndex + 1;
  const newTargetDataIndex = computeNewLayerDataIndex(
    fromVisIdx,
    targetSlot,
    totalCount
  );
  if (newTargetDataIndex === null) return null;

  return {
    visualIndex: chosenRow.visualIndex,
    position,
    targetSlot,
    newTargetDataIndex,
  };
}
