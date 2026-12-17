import { Layer } from "@/lib/types/image.gen";

export interface MarqueeBox {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Expands a layer ID selection so that selecting any member of a group
 * includes all visible, unlocked layers sharing that group_id (preserving order).
 */
export function expandSelectionToGroups(
  layers: Layer[],
  ids: string[]
): string[] {
  const idSet = new Set(ids);
  const touchedGroups = new Set<string>();
  for (const l of layers) {
    if (idSet.has(l.id) && l.group_id) {
      touchedGroups.add(l.group_id);
    }
  }

  const out: string[] = [];
  const seen = new Set<string>();
  for (const l of layers) {
    if (
      idSet.has(l.id) ||
      (l.group_id &&
        touchedGroups.has(l.group_id) &&
        l.visible !== false &&
        !l.locked)
    ) {
      if (!seen.has(l.id)) {
        seen.add(l.id);
        out.push(l.id);
      }
    }
  }
  return out;
}

/**
 * Computes layer IDs hit by a canvas marquee drag box:
 * - Skips hidden and locked layers
 * - Background layers match only when fully enclosed inside the marquee box
 * - Other layers match on overlap
 * - Expands any hit into its visible, unlocked group siblings
 */
export function computeMarqueeHits(layers: Layer[], box: MarqueeBox): string[] {
  const rawHits: string[] = [];
  for (const l of layers) {
    if (l.visible === false || l.locked) continue;

    if (l.type === "background") {
      const enclosed =
        box.minX <= l.x &&
        box.maxX >= l.x + l.width &&
        box.minY <= l.y &&
        box.maxY >= l.y + l.height;
      if (enclosed) {
        rawHits.push(l.id);
      }
    } else {
      const overlaps =
        l.x <= box.maxX &&
        l.x + l.width >= box.minX &&
        l.y <= box.maxY &&
        l.y + l.height >= box.minY;
      if (overlaps) {
        rawHits.push(l.id);
      }
    }
  }

  return expandSelectionToGroups(layers, rawHits);
}
