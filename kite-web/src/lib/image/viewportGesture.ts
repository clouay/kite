export interface TwoFingerPoint {
  x: number;
  y: number;
}

export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

export const IMAGE_DEFAULT_MIN_ZOOM = 0.25;
export const IMAGE_DEFAULT_MAX_ZOOM = 3;

export type TranslateExtent = [[number, number], [number, number]];

export interface ZoomBounds {
  minZoom: number;
  maxZoom: number;
}

/**
 * Computes sensible min/max zoom caps based on the image canvas size and
 * current viewport dimensions so the canvas stays readable at minimum zoom
 * and small canvases can still zoom in comfortably for detail work.
 */
export function computeCanvasZoomBounds(
  canvasWidth: number,
  canvasHeight: number,
  viewportWidth: number,
  viewportHeight: number
): ZoomBounds {
  const safeCanvasW = Math.max(16, canvasWidth || 800);
  const safeCanvasH = Math.max(16, canvasHeight || 400);
  const longerSide = Math.max(safeCanvasW, safeCanvasH);
  const fitZoom =
    viewportWidth > 0 && viewportHeight > 0
      ? Math.min(
          (viewportWidth * 0.85) / safeCanvasW,
          (viewportHeight * 0.85) / safeCanvasH
        )
      : 0.8;
  const targetMin = Math.max(220 / longerSide, fitZoom * 0.4);
  const upperMinCap = Math.min(0.5, fitZoom * 0.85);
  const minZoom =
    Math.round(Math.max(0.1, Math.min(upperMinCap, targetMin)) * 1000) / 1000;
  const maxZoom = Math.max(
    longerSide <= 256 ? 4 : IMAGE_DEFAULT_MAX_ZOOM,
    minZoom + 0.5
  );
  return { minZoom, maxZoom };
}

/**
 * Computes the pannable world extent around the canvas so users can always
 * center the canvas comfortably at `minZoom` without getting lost in void.
 */
export function computeCanvasTranslateExtent(
  canvasWidth: number,
  canvasHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  minZoom: number
): TranslateExtent {
  const safeCanvasW = Math.max(16, canvasWidth || 800);
  const safeCanvasH = Math.max(16, canvasHeight || 400);
  const safeMinZoom = Math.max(0.1, minZoom || IMAGE_DEFAULT_MIN_ZOOM);

  const minSpanX =
    viewportWidth > 0 ? viewportWidth / safeMinZoom : safeCanvasW * 2;
  const minSpanY =
    viewportHeight > 0 ? viewportHeight / safeMinZoom : safeCanvasH * 2;

  const baseMarginX = Math.max(450, Math.round(safeCanvasW * 0.65));
  const baseMarginY = Math.max(450, Math.round(safeCanvasH * 0.65));
  const marginX = Math.ceil(
    Math.max(baseMarginX, (minSpanX - safeCanvasW) / 2 + 150)
  );
  const marginY = Math.ceil(
    Math.max(baseMarginY, (minSpanY - safeCanvasH) / 2 + 150)
  );

  return [
    [-marginX, -marginY],
    [safeCanvasW + marginX, safeCanvasH + marginY],
  ];
}

/**
 * Clamps a viewport's zoom and pan offsets to keep the visible window inside
 * the configured `translateExtent`.
 */
export function clampViewportToExtent(
  vp: ViewportState,
  viewportWidth: number,
  viewportHeight: number,
  minZoom: number,
  maxZoom: number,
  extent: TranslateExtent
): ViewportState {
  const zoom = Math.min(maxZoom, Math.max(minZoom, vp.zoom));
  const [[minX, minY], [maxX, maxY]] = extent;

  let x = vp.x;
  if (viewportWidth > 0) {
    const minVpX = viewportWidth - maxX * zoom;
    const maxVpX = -minX * zoom;
    if (minVpX <= maxVpX) {
      x = Math.min(maxVpX, Math.max(minVpX, x));
    } else {
      x = viewportWidth / 2 - ((minX + maxX) / 2) * zoom;
    }
  }

  let y = vp.y;
  if (viewportHeight > 0) {
    const minVpY = viewportHeight - maxY * zoom;
    const maxVpY = -minY * zoom;
    if (minVpY <= maxVpY) {
      y = Math.min(maxVpY, Math.max(minVpY, y));
    } else {
      y = viewportHeight / 2 - ((minY + maxY) / 2) * zoom;
    }
  }

  return { x, y, zoom };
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
  minZoom = IMAGE_DEFAULT_MIN_ZOOM,
  maxZoom = IMAGE_DEFAULT_MAX_ZOOM,
  clamp?: {
    viewportWidth: number;
    viewportHeight: number;
    extent: TranslateExtent;
  }
): ViewportState {
  const safeStartDist = Math.max(startDist, 10);
  const safeCurrDist = Math.max(currDist, 10);
  const nextZoom = Math.min(
    maxZoom,
    Math.max(minZoom, startVp.zoom * (safeCurrDist / safeStartDist))
  );
  const nextX =
    currMid.x - ((startMid.x - startVp.x) / startVp.zoom) * nextZoom;
  const nextY =
    currMid.y - ((startMid.y - startVp.y) / startVp.zoom) * nextZoom;
  const next = { x: nextX, y: nextY, zoom: nextZoom };
  if (clamp) {
    return clampViewportToExtent(
      next,
      clamp.viewportWidth,
      clamp.viewportHeight,
      minZoom,
      maxZoom,
      clamp.extent
    );
  }
  return next;
}
