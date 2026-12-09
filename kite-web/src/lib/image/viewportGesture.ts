export interface TwoFingerPoint {
  x: number;
  y: number;
}

export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

/**
 * Computes the midpoint (relative to the container rect) and Euclidean distance
 * between two touch points, clamped to at least 10px to avoid division spikes.
 */
export function getTouchMidpointAndDistance(
  p1: TwoFingerPoint,
  p2: TwoFingerPoint,
  rect: { left: number; top: number }
): { midX: number; midY: number; dist: number } {
  const midX = (p1.x + p2.x) / 2 - rect.left;
  const midY = (p1.y + p2.y) / 2 - rect.top;
  const dist = Math.max(Math.hypot(p2.x - p1.x, p2.y - p1.y), 10);
  return { midX, midY, dist };
}

/**
 * Computes the next pan/zoom viewport so the flow point under `startMid` at
 * `startVp` tracks `currMid` as pinch distance scales from `startDist` to `currDist`.
 */
export function computeTwoFingerViewport(
  startVp: ViewportState,
  startMid: TwoFingerPoint,
  currMid: TwoFingerPoint,
  startDist: number,
  currDist: number,
  minZoom = 0.1,
  maxZoom = 3
): ViewportState {
  const safeStartDist = Math.max(startDist, 10);
  const safeCurrDist = Math.max(currDist, 10);
  const nextZoom = Math.min(
    maxZoom,
    Math.max(minZoom, startVp.zoom * (safeCurrDist / safeStartDist))
  );
  const nextX = currMid.x - ((startMid.x - startVp.x) / startVp.zoom) * nextZoom;
  const nextY = currMid.y - ((startMid.y - startVp.y) / startVp.zoom) * nextZoom;
  return { x: nextX, y: nextY, zoom: nextZoom };
}
