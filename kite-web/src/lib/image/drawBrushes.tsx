import React from "react";
import { getStroke, StrokeOptions } from "perfect-freehand";
import { Point } from "@/lib/types/image.gen";
import {
  buildSmoothSvgPath,
  getSvgDashArray,
  simplifyPoints,
} from "./vectorPath";

export type DrawBrushType =
  | "pen"
  | "pencil"
  | "marker"
  | "highlighter"
  | "brush"
  | "crayon"
  | "spray";

export interface DrawBrushPreset {
  id: DrawBrushType;
  label: string;
  description: string;
  defaultSize: number;
  defaultOpacity: number;
  lineCap: "round" | "butt" | "square";
  smooth: boolean;
  supportsDash: boolean;
}

export const DRAW_BRUSH_PRESETS: DrawBrushPreset[] = [
  {
    id: "pen",
    label: "Pen",
    description: "Crisp uniform line with smooth rounded ends.",
    defaultSize: 4,
    defaultOpacity: 1,
    lineCap: "round",
    smooth: true,
    supportsDash: true,
  },
  {
    id: "pencil",
    label: "Pencil",
    description: "Fine graphite stroke with subtle grain texture.",
    defaultSize: 3,
    defaultOpacity: 0.9,
    lineCap: "round",
    smooth: false,
    supportsDash: true,
  },
  {
    id: "marker",
    label: "Marker",
    description: "Bold chisel-tip stroke with crisp squared ends.",
    defaultSize: 10,
    defaultOpacity: 1,
    lineCap: "square",
    smooth: true,
    supportsDash: true,
  },
  {
    id: "highlighter",
    label: "Highlighter",
    description: "Wide translucent chisel highlight over content.",
    defaultSize: 18,
    defaultOpacity: 0.35,
    lineCap: "butt",
    smooth: true,
    supportsDash: false,
  },
  {
    id: "brush",
    label: "Brush",
    description: "Layered painterly stroke with soft feathered edges.",
    defaultSize: 14,
    defaultOpacity: 0.92,
    lineCap: "round",
    smooth: true,
    supportsDash: false,
  },
  {
    id: "crayon",
    label: "Crayon",
    description: "Textured wax speckles along the stroke path.",
    defaultSize: 12,
    defaultOpacity: 0.95,
    lineCap: "round",
    smooth: false,
    supportsDash: false,
  },
  {
    id: "spray",
    label: "Spray",
    description: "Soft airbrush mist scattered around the stroke.",
    defaultSize: 18,
    defaultOpacity: 0.85,
    lineCap: "round",
    smooth: true,
    supportsDash: false,
  },
];

export const DRAW_COLOR_PALETTE = [
  "#ffffff",
  "#111827",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#3b82f6",
  "#6366f1",
  "#a855f7",
  "#ec4899",
  "#94a3b8",
];

export function normalizeBrushType(brush?: string): DrawBrushType {
  switch (brush) {
    case "pencil":
    case "marker":
    case "highlighter":
    case "brush":
    case "crayon":
    case "spray":
    case "pen":
      return brush;
    default:
      return "pen";
  }
}

export function getBrushPreset(brush?: string): DrawBrushPreset {
  const norm = normalizeBrushType(brush);
  return DRAW_BRUSH_PRESETS.find((b) => b.id === norm) || DRAW_BRUSH_PRESETS[0];
}

/** Deterministic PRNG matching Go's texture particle sequence for identical SVG/PNG parity. */
export function nextRand(seed: number): number {
  let x = seed | 0;
  if (x === 0) x = 1;
  x ^= x << 13;
  x ^= x >>> 17;
  x ^= x << 5;
  return x;
}

export function randFloat(seed: number): [number, number] {
  const next = nextRand(seed);
  return [((next >>> 0) % 10000) / 10000, next];
}

export function getBrushStrokeOptions(
  brush: DrawBrushType,
  size: number,
  hasRealPressure: boolean
): StrokeOptions {
  const simulatePressure = !hasRealPressure;
  switch (brush) {
    case "pencil":
      return {
        size: Math.max(1.5, size * 0.85),
        thinning: 0.35,
        smoothing: 0.25,
        streamline: 0.25,
        start: { taper: size * 0.4, cap: true },
        end: { taper: size * 0.5, cap: true },
        simulatePressure,
      };
    case "marker":
      return {
        size,
        thinning: 0.14,
        smoothing: 0.65,
        streamline: 0.55,
        start: { taper: 0, cap: true },
        end: { taper: 0, cap: true },
        simulatePressure,
      };
    case "highlighter":
      return {
        size,
        thinning: 0.04,
        smoothing: 0.7,
        streamline: 0.65,
        start: { taper: 0, cap: false },
        end: { taper: 0, cap: false },
        simulatePressure: false,
      };
    case "brush":
      return {
        size: size * 1.15,
        thinning: 0.78,
        smoothing: 0.75,
        streamline: 0.65,
        start: { taper: size * 1.4, cap: true },
        end: { taper: size * 1.8, cap: true },
        simulatePressure,
      };
    case "crayon":
      return {
        size,
        thinning: 0.22,
        smoothing: 0.2,
        streamline: 0.2,
        start: { taper: size * 0.2, cap: true },
        end: { taper: size * 0.25, cap: true },
        simulatePressure,
      };
    case "pen":
    default:
      return {
        size,
        thinning: 0.52,
        smoothing: 0.6,
        streamline: 0.5,
        easing: (t) => t,
        start: { taper: size * 0.6, cap: true },
        end: { taper: size * 0.8, cap: true },
        simulatePressure,
      };
  }
}

export function computeStrokeOutline(
  points: Point[],
  brushType: DrawBrushType,
  strokeWidth: number
): Point[] {
  if (brushType === "spray" || points.length < 2) {
    return [];
  }
  const sw = Math.min(40, Math.max(1, strokeWidth || 4));
  const hasRealPressure = points.some(
    (p) => typeof p.p === "number" && p.p > 0 && p.p !== 0.5
  );
  const rawOutline = getStroke(
    points.map((p) => [p.x, p.y, p.p ?? 0.5] as [number, number, number]),
    getBrushStrokeOptions(brushType, sw, hasRealPressure)
  );
  if (rawOutline.length < 3) {
    return [];
  }
  const outlinePts: Point[] = rawOutline.map(([x, y]) => ({ x, y }));
  if (outlinePts.length > 60) {
    const simplified = simplifyPoints(outlinePts, 0.35);
    return simplified.length >= 3 ? simplified : outlinePts;
  }
  return outlinePts;
}

/** Converts a closed polygon outline to a smooth SVG quadratic spline path (matches Go traceClosedSmoothOutline). */
export function getSvgPathFromOutline(outline: Point[]): string {
  const len = outline.length;
  if (len < 3) return "";
  const first = outline[0];
  const last = outline[len - 1];
  let d = `M ${((last.x + first.x) / 2).toFixed(2)} ${(
    (last.y + first.y) /
    2
  ).toFixed(2)}`;
  for (let i = 0; i < len; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % len];
    d += ` Q ${a.x.toFixed(2)} ${a.y.toFixed(2)} ${((a.x + b.x) / 2).toFixed(
      2
    )} ${((a.y + b.y) / 2).toFixed(2)}`;
  }
  return `${d} Z`;
}

export function resamplePolyline(
  pts: Point[],
  spacing: number,
  maxSamples = 260
): Point[] {
  if (pts.length === 0) return [];
  if (pts.length === 1) return [pts[0]];
  const step = Math.max(2, spacing);
  const out: Point[] = [pts[0]];
  let accum = 0;

  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (segLen < 0.001) continue;
    let dist = step - accum;
    while (dist <= segLen && out.length < maxSamples) {
      const t = dist / segLen;
      out.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      });
      dist += step;
    }
    accum = segLen - (dist - step);
    if (out.length >= maxSamples) break;
  }

  const last = pts[pts.length - 1];
  if (
    out.length < maxSamples &&
    Math.hypot(last.x - out[out.length - 1].x, last.y - out[out.length - 1].y) >
      1
  ) {
    out.push(last);
  }
  return out;
}

export function renderDrawStrokeSvg({
  key,
  points,
  outline,
  color,
  strokeWidth,
  dashStyle,
  brushType,
  opacity,
  smooth,
  lineCapOverride,
}: {
  key: React.Key;
  points: Point[];
  outline?: Point[];
  color: string;
  strokeWidth: number;
  dashStyle?: string;
  brushType?: string;
  opacity?: number;
  smooth: boolean;
  lineCapOverride?: "round" | "butt" | "square";
}): React.ReactNode {
  if (points.length === 0) return null;
  const brush = normalizeBrushType(brushType);
  const preset = getBrushPreset(brush);
  const sw = Math.min(40, Math.max(1, strokeWidth || preset.defaultSize));
  const alpha =
    opacity !== undefined && Number.isFinite(opacity)
      ? Math.max(0.05, Math.min(1, opacity))
      : preset.defaultOpacity;
  const cap = lineCapOverride || preset.lineCap;
  const dash = preset.supportsDash
    ? getSvgDashArray(dashStyle, sw, cap)
    : undefined;

  if (points.length === 1) {
    if (brush === "spray") {
      const dots: React.ReactNode[] = [];
      let seed = Math.round(points[0].x * 31 + points[0].y * 17) | 0 || 42;
      const radius = sw * 1.05;
      for (let i = 0; i < 28; i++) {
        let u1: number, u2: number, u3: number, u4: number;
        [u1, seed] = randFloat(seed);
        [u2, seed] = randFloat(seed);
        [u3, seed] = randFloat(seed);
        [u4, seed] = randFloat(seed);
        const angle = u1 * Math.PI * 2;
        const dist = (u2 + u3) * 0.5 * radius;
        const dotR = Math.max(0.45, Math.min(1.3, 0.45 + u4 * 0.75));
        dots.push(
          <circle
            key={i}
            cx={points[0].x + Math.cos(angle) * dist}
            cy={points[0].y + Math.sin(angle) * dist}
            r={dotR}
            fill={color}
            fillOpacity={0.14 + (1 - dist / radius) * 0.42}
          />
        );
      }
      return (
        <g key={key} opacity={alpha}>
          {dots}
        </g>
      );
    }
    return (
      <circle
        key={key}
        cx={points[0].x}
        cy={points[0].y}
        r={sw / 2}
        fill={color}
        opacity={alpha}
      />
    );
  }

  if (brush === "spray") {
    const samples = resamplePolyline(points, Math.max(2, sw * 0.22), 260);
    let seed = Math.round(points[0].x * 53 + points[0].y * 37) | 0 || 97;
    const dots: React.ReactNode[] = [];
    const radius = sw * 1.05;
    const perStep = Math.min(18, Math.max(8, Math.round(sw * 0.9)));
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i];
      for (let k = 0; k < perStep; k++) {
        let u1: number, u2: number, u3: number, u4: number;
        [u1, seed] = randFloat(seed);
        [u2, seed] = randFloat(seed);
        [u3, seed] = randFloat(seed);
        [u4, seed] = randFloat(seed);
        const angle = u1 * Math.PI * 2;
        const dist = (u2 + u3) * 0.5 * radius;
        const dotR = Math.max(0.45, Math.min(1.3, 0.45 + u4 * 0.75));
        dots.push(
          <circle
            key={`${i}-${k}`}
            cx={p.x + Math.cos(angle) * dist}
            cy={p.y + Math.sin(angle) * dist}
            r={dotR}
            fill={color}
            fillOpacity={0.14 + (1 - dist / radius) * 0.42}
          />
        );
      }
    }
    return (
      <g key={key} opacity={alpha}>
        {dots}
      </g>
    );
  }

  if (dash && preset.supportsDash) {
    const dashedD = buildSmoothSvgPath(points, preset.smooth && smooth);
    return (
      <path
        key={key}
        d={dashedD}
        fill="none"
        stroke={color}
        strokeWidth={brush === "pencil" ? Math.max(1, sw * 0.78) : sw}
        strokeOpacity={alpha}
        strokeLinecap={cap}
        strokeLinejoin={brush === "marker" ? "bevel" : "round"}
        strokeDasharray={dash}
      />
    );
  }

  const poly =
    outline && outline.length >= 3
      ? outline
      : computeStrokeOutline(points, brush, sw);
  const d = poly.length >= 3 ? getSvgPathFromOutline(poly) : "";
  if (!d) {
    const fallbackD = buildSmoothSvgPath(points, preset.smooth && smooth);
    return (
      <path
        key={key}
        d={fallbackD}
        fill="none"
        stroke={color}
        strokeWidth={sw}
        strokeOpacity={alpha}
        strokeLinecap={cap}
        strokeLinejoin="round"
      />
    );
  }

  if (brush === "brush") {
    return (
      <g key={key} opacity={alpha}>
        <path
          d={d}
          fill={color}
          fillOpacity={0.22}
          stroke={color}
          strokeWidth={Math.max(1, sw * 0.22)}
          strokeOpacity={0.22}
          strokeLinejoin="round"
        />
        <path d={d} fill={color} fillOpacity={0.92} />
      </g>
    );
  }

  if (brush === "pencil") {
    const samples = resamplePolyline(points, Math.max(2, sw * 0.45), 220);
    let seed = Math.round(points[0].x * 13 + points[0].y * 29) | 0 || 19;
    const grain: React.ReactNode[] = [];
    const spread = sw * 0.38;
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i];
      for (let g = 0; g < 2; g++) {
        let u1: number, u2: number, u3: number;
        [u1, seed] = randFloat(seed);
        [u2, seed] = randFloat(seed);
        [u3, seed] = randFloat(seed);
        const ox = (u1 - 0.5) * spread * 2;
        const oy = (u2 - 0.5) * spread * 2;
        grain.push(
          <circle
            key={`${i}-${g}`}
            cx={p.x + ox}
            cy={p.y + oy}
            r={Math.max(0.4, Math.min(0.95, 0.4 + u3 * 0.5))}
            fill={color}
            fillOpacity={0.25 + u3 * 0.35}
          />
        );
      }
    }
    return (
      <g key={key} opacity={alpha}>
        <path d={d} fill={color} fillOpacity={0.82} />
        {grain}
      </g>
    );
  }

  if (brush === "crayon") {
    const samples = resamplePolyline(points, Math.max(1.8, sw * 0.2), 260);
    let seed = Math.round(points[0].x * 41 + points[0].y * 23) | 0 || 73;
    const flecks: React.ReactNode[] = [];
    const spread = sw * 0.42;
    const perStep = Math.min(14, Math.max(6, Math.round(sw * 0.7)));
    for (let i = 0; i < samples.length; i++) {
      const p = samples[i];
      for (let k = 0; k < perStep; k++) {
        let u1: number, u2: number, u3: number;
        [u1, seed] = randFloat(seed);
        [u2, seed] = randFloat(seed);
        [u3, seed] = randFloat(seed);
        const angle = u1 * Math.PI * 2;
        const dist = Math.sqrt(u2) * spread;
        const dotR = Math.max(0.45, Math.min(1.25, 0.45 + u3 * 0.75));
        flecks.push(
          <circle
            key={`${i}-${k}`}
            cx={p.x + Math.cos(angle) * dist}
            cy={p.y + Math.sin(angle) * dist}
            r={dotR}
            fill={color}
            fillOpacity={0.32 + u3 * 0.5}
          />
        );
      }
    }
    return (
      <g key={key} opacity={alpha}>
        <path d={d} fill={color} fillOpacity={0.52} />
        {flecks}
      </g>
    );
  }

  // "pen", "marker", "highlighter"
  return <path key={key} d={d} fill={color} fillOpacity={alpha} />;
}
