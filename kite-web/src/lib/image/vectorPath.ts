import { DrawStroke, Layer, Point } from "@/lib/types/image.gen";

export function shortenLineSegment(
  p0: Point,
  p1: Point,
  trimStart: number,
  trimEnd: number
): [Point, Point] {
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= 1e-6 || dist <= trimStart + trimEnd) {
    return [p0, p1];
  }
  const ux = dx / dist;
  const uy = dy / dist;
  return [
    { x: p0.x + ux * trimStart, y: p0.y + uy * trimStart },
    { x: p1.x - ux * trimEnd, y: p1.y - uy * trimEnd },
  ];
}

export function buildSmoothSvgPath(pts: Point[], smooth: boolean): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) {
    return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  }
  if (!smooth || pts.length === 2) {
    return pts
      .map(
        (p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`
      )
      .join(" ");
  }

  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i].x + pts[i + 1].x) / 2;
    const midY = (pts[i].y + pts[i + 1].y) / 2;
    d += ` Q ${pts[i].x.toFixed(2)} ${pts[i].y.toFixed(2)} ${midX.toFixed(
      2
    )} ${midY.toFixed(2)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(2)} ${last.y.toFixed(2)}`;
  return d;
}

export function getSvgDashArray(
  dashStyle?: string,
  strokeWidth = 4,
  lineCap = "round"
): string | undefined {
  const style = (dashStyle || "solid").toLowerCase();
  const sw = Math.max(1, strokeWidth);
  if (style === "dashed") {
    return `${(sw * 3).toFixed(1)} ${(sw * 2).toFixed(1)}`;
  }
  if (style === "dotted") {
    if (lineCap === "butt" || lineCap === "square") {
      return `${sw.toFixed(1)} ${(sw * 1.5).toFixed(1)}`;
    }
    return `${Math.max(1, sw * 0.2).toFixed(1)} ${(sw * 2).toFixed(1)}`;
  }
  return undefined;
}

export interface MarkerGeometry {
  kind: "arrow" | "circle" | "diamond";
  points?: string;
  cx?: number;
  cy?: number;
  r?: number;
}

export function buildMarkerProps(
  tip: Point,
  angle: number,
  marker?: string,
  strokeWidth = 4
): MarkerGeometry | null {
  const m = (marker || "none").toLowerCase();
  if (!m || m === "none") return null;
  const size = Math.max(8, strokeWidth * 2.8);

  if (m === "arrow") {
    const wingAngle = (150 * Math.PI) / 180;
    const p1 = {
      x: tip.x + size * Math.cos(angle + wingAngle),
      y: tip.y + size * Math.sin(angle + wingAngle),
    };
    const p2 = {
      x: tip.x + size * Math.cos(angle - wingAngle),
      y: tip.y + size * Math.sin(angle - wingAngle),
    };
    return {
      kind: "arrow",
      points: `${tip.x.toFixed(2)},${tip.y.toFixed(2)} ${p1.x.toFixed(
        2
      )},${p1.y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`,
    };
  }

  if (m === "circle") {
    return {
      kind: "circle",
      cx: tip.x,
      cy: tip.y,
      r: size * 0.4,
    };
  }

  if (m === "diamond") {
    const halfLen = size * 0.55;
    const halfW = size * 0.35;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const nx = -sinA;
    const ny = cosA;
    const front = { x: tip.x + halfLen * cosA, y: tip.y + halfLen * sinA };
    const back = { x: tip.x - halfLen * cosA, y: tip.y - halfLen * sinA };
    const top = { x: tip.x + halfW * nx, y: tip.y + halfW * ny };
    const bottom = { x: tip.x - halfW * nx, y: tip.y - halfW * ny };
    return {
      kind: "diamond",
      points: `${front.x.toFixed(2)},${front.y.toFixed(2)} ${top.x.toFixed(
        2
      )},${top.y.toFixed(2)} ${back.x.toFixed(2)},${back.y.toFixed(
        2
      )} ${bottom.x.toFixed(2)},${bottom.y.toFixed(2)}`,
    };
  }

  return null;
}

export function computeLineGeometry(layer: Layer) {
  const w = Math.max(1, layer.width || 1);
  const h = Math.max(1, layer.height || 1);
  const sw = Math.min(40, Math.max(1, layer.stroke_width || 4));
  const lineType = (layer.line_type || "straight").toLowerCase();
  const smooth = layer.smooth !== false;

  const rawPts =
    layer.points && layer.points.length >= 2
      ? layer.points.map((p) => ({ x: p.x * w, y: p.y * h }))
      : [
          { x: 0, y: h / 2 },
          { x: w, y: h / 2 },
        ];

  const p0 = rawPts[0];
  const p1 = rawPts[rawPts.length - 1];
  const markerSize = Math.max(8, sw * 2.8);
  const trimStart =
    (layer.start_cap || "").toLowerCase() === "arrow" ? markerSize * 0.5 : 0;
  const trimEnd =
    (layer.end_cap || "").toLowerCase() === "arrow" ? markerSize * 0.5 : 0;

  let startTip = p0;
  let endTip = p1;
  let startAngle = Math.atan2(p0.y - p1.y, p0.x - p1.x);
  let endAngle = Math.atan2(p1.y - p0.y, p1.x - p0.x);
  let controlPoint: Point | undefined;
  let svgPath = "";

  if (lineType === "curved") {
    const rawCurve = layer.curve ?? 35;
    const curve = Math.max(-100, Math.min(100, rawCurve));
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dist = Math.hypot(dx, dy);
    const mid = { x: (p0.x + p1.x) / 2, y: (p0.y + p1.y) / 2 };
    if (dist > 1e-6) {
      const nx = -dy / dist;
      const ny = dx / dist;
      const bend = (curve / 100) * (dist * 0.4);
      controlPoint = { x: mid.x + nx * bend, y: mid.y + ny * bend };
    } else {
      controlPoint = mid;
    }
    startAngle = Math.atan2(p0.y - controlPoint.y, p0.x - controlPoint.x);
    endAngle = Math.atan2(p1.y - controlPoint.y, p1.x - controlPoint.x);
    const [sp0] = shortenLineSegment(p0, controlPoint, trimStart, 0);
    const [, ep1] = shortenLineSegment(controlPoint, p1, 0, trimEnd);
    svgPath = `M ${sp0.x.toFixed(2)} ${sp0.y.toFixed(
      2
    )} Q ${controlPoint.x.toFixed(2)} ${controlPoint.y.toFixed(
      2
    )} ${ep1.x.toFixed(2)} ${ep1.y.toFixed(2)}`;
  } else if (lineType === "elbow") {
    const elbowOffset = Math.max(-100, Math.min(100, layer.curve ?? 0));
    const t = Math.max(0, Math.min(1, 0.5 + elbowOffset / 200));
    const midX = p0.x + (p1.x - p0.x) * t;
    controlPoint = { x: midX, y: (p0.y + p1.y) / 2 };
    const elbowPts = [p0, { x: midX, y: p0.y }, { x: midX, y: p1.y }, p1];
    startAngle =
      Math.abs(p0.x - midX) < 1e-6
        ? Math.atan2(p0.y - p1.y, 0)
        : Math.atan2(0, p0.x - midX);
    endAngle =
      Math.abs(p1.x - midX) < 1e-6
        ? Math.atan2(p1.y - p0.y, 0)
        : Math.atan2(0, p1.x - midX);
    const trimmed = elbowPts.map((pt) => ({ ...pt }));
    [trimmed[0]] = shortenLineSegment(trimmed[0], trimmed[1], trimStart, 0);
    [, trimmed[trimmed.length - 1]] = shortenLineSegment(
      trimmed[trimmed.length - 2],
      trimmed[trimmed.length - 1],
      0,
      trimEnd
    );
    svgPath = buildSmoothSvgPath(trimmed, false);
  } else if (lineType === "freeform") {
    startAngle = Math.atan2(
      rawPts[0].y - rawPts[1].y,
      rawPts[0].x - rawPts[1].x
    );
    endAngle = Math.atan2(
      rawPts[rawPts.length - 1].y - rawPts[rawPts.length - 2].y,
      rawPts[rawPts.length - 1].x - rawPts[rawPts.length - 2].x
    );
    const trimmed = rawPts.map((pt) => ({ ...pt }));
    [trimmed[0]] = shortenLineSegment(trimmed[0], trimmed[1], trimStart, 0);
    [, trimmed[trimmed.length - 1]] = shortenLineSegment(
      trimmed[trimmed.length - 2],
      trimmed[trimmed.length - 1],
      0,
      trimEnd
    );
    svgPath = buildSmoothSvgPath(trimmed, smooth);
  } else {
    const [sp0, sp1] = shortenLineSegment(p0, p1, trimStart, trimEnd);
    svgPath = `M ${sp0.x.toFixed(2)} ${sp0.y.toFixed(2)} L ${sp1.x.toFixed(
      2
    )} ${sp1.y.toFixed(2)}`;
  }

  return {
    pts: rawPts,
    svgPath,
    startTip,
    startAngle,
    endTip,
    endAngle,
    controlPoint,
    strokeWidth: sw,
    lineType,
  };
}

function perpendicularDistance(
  pt: Point,
  lineStart: Point,
  lineEnd: Point
): number {
  const dx = lineEnd.x - lineStart.x;
  const dy = lineEnd.y - lineStart.y;
  const mag = Math.hypot(dx, dy);
  if (mag < 1e-6) return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);
  return (
    Math.abs(
      dy * pt.x - dx * pt.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x
    ) / mag
  );
}

export function simplifyPoints(pts: Point[], epsilon = 1.2): Point[] {
  if (pts.length <= 2) return pts;
  let maxDist = 0;
  let maxIndex = 0;
  const last = pts.length - 1;
  for (let i = 1; i < last; i++) {
    const d = perpendicularDistance(pts[i], pts[0], pts[last]);
    if (d > maxDist) {
      maxDist = d;
      maxIndex = i;
    }
  }
  if (maxDist > epsilon) {
    const left = simplifyPoints(pts.slice(0, maxIndex + 1), epsilon);
    const right = simplifyPoints(pts.slice(maxIndex), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [pts[0], pts[last]];
}

export interface StrokeInput {
  points: Point[];
  outline?: Point[];
  color?: string;
  stroke_width?: number;
  dash_style?: string;
  brush_type?: string;
  opacity?: number;
}

export function normalizeStrokesToLayerBox(strokes: StrokeInput[]): {
  x: number;
  y: number;
  width: number;
  height: number;
  strokes: DrawStroke[];
} | null {
  const nonEmpty = strokes.filter((s) => s.points.length > 0);
  if (nonEmpty.length === 0) return null;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const s of nonEmpty) {
    const sw = s.stroke_width || 4;
    const hasOutline = Boolean(s.outline && s.outline.length >= 3);
    let extraSpread = 0;
    if (s.brush_type === "spray") {
      extraSpread = Math.ceil(sw * 1.1);
    } else if (s.brush_type === "crayon") {
      extraSpread = Math.ceil(sw * 0.45);
    } else if (s.brush_type === "brush") {
      extraSpread = Math.ceil(sw * 0.25);
    }
    const pad = (hasOutline ? 4 : Math.ceil(sw / 2) + 4) + extraSpread;

    for (const p of s.points) {
      if (p.x - pad < minX) minX = p.x - pad;
      if (p.y - pad < minY) minY = p.y - pad;
      if (p.x + pad > maxX) maxX = p.x + pad;
      if (p.y + pad > maxY) maxY = p.y + pad;
    }
    if (hasOutline && s.outline) {
      for (const p of s.outline) {
        if (p.x - 4 < minX) minX = p.x - 4;
        if (p.y - 4 < minY) minY = p.y - 4;
        if (p.x + 4 > maxX) maxX = p.x + 4;
        if (p.y + 4 > maxY) maxY = p.y + 4;
      }
    }
  }

  const rawW = Math.max(20, Math.round(maxX - minX));
  const rawH = Math.max(20, Math.round(maxY - minY));

  const x = Math.round(minX - Math.max(0, (rawW - (maxX - minX)) / 2));
  const y = Math.round(minY - Math.max(0, (rawH - (maxY - minY)) / 2));

  const normalizedStrokes: DrawStroke[] = nonEmpty.map((s) => ({
    points: s.points.map((p) => ({
      x: Number(((p.x - x) / rawW).toFixed(4)),
      y: Number(((p.y - y) / rawH).toFixed(4)),
      ...(p.p !== undefined ? { p: Number(p.p.toFixed(3)) } : {}),
    })),
    ...(s.outline && s.outline.length >= 3
      ? {
          outline: s.outline.map((p) => ({
            x: Number(((p.x - x) / rawW).toFixed(4)),
            y: Number(((p.y - y) / rawH).toFixed(4)),
          })),
        }
      : {}),
    color: s.color,
    stroke_width: s.stroke_width,
    dash_style: s.dash_style,
    brush_type: s.brush_type,
    opacity: s.opacity,
  }));

  return { x, y, width: rawW, height: rawH, strokes: normalizedStrokes };
}

export function denormalizeDrawStrokes(layer: Layer): StrokeInput[] {
  const w = Math.max(1, layer.width || 1);
  const h = Math.max(1, layer.height || 1);
  const x = layer.x || 0;
  const y = layer.y || 0;
  return (layer.strokes || []).map((s) => ({
    points: s.points.map((p) => ({
      x: x + p.x * w,
      y: y + p.y * h,
      ...(p.p !== undefined ? { p: p.p } : {}),
    })),
    ...(s.outline && s.outline.length >= 3
      ? {
          outline: s.outline.map((p) => ({
            x: x + p.x * w,
            y: y + p.y * h,
          })),
        }
      : {}),
    color: s.color || layer.color,
    stroke_width: s.stroke_width || layer.stroke_width,
    dash_style: s.dash_style || layer.dash_style,
    brush_type: s.brush_type || layer.brush_type,
    opacity: s.opacity,
  }));
}
