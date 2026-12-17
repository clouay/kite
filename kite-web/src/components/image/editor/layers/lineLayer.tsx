import React, { useMemo, useState } from "react";
import { MinusIcon } from "lucide-react";
import { useReactFlow } from "@xyflow/react";
import env from "@/lib/env/client";
import { Layer, Point } from "@/lib/types/image.gen";
import { useImageEditorStore } from "@/lib/image/state";
import { snapToStep, useEditorSettingsStore } from "@/lib/state/editorSettings";
import {
  buildMarkerProps,
  computeLineGeometry,
  getSvgDashArray,
} from "@/lib/image/vectorPath";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ColorInput } from "../ColorPicker";
import { ShadowControls } from "./sharedControls";
import {
  LayerDefinition,
  LayerInspectorProps,
  LayerRenderProps,
} from "./types";

function markerElement(
  keyPrefix: string,
  tip: Point,
  angle: number,
  marker: string | undefined,
  strokeWidth: number,
  color: string
) {
  const geom = buildMarkerProps(tip, angle, marker, strokeWidth);
  if (!geom) return null;
  if (geom.kind === "circle") {
    return (
      <circle
        key={keyPrefix}
        cx={geom.cx}
        cy={geom.cy}
        r={geom.r}
        fill={color}
      />
    );
  }
  return <polygon key={keyPrefix} points={geom.points} fill={color} />;
}

function normalizeLinePointsUpdate(
  canvasPts: Point[],
  strokeWidth: number
): Pick<Layer, "x" | "y" | "width" | "height" | "points"> {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of canvasPts) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }

  const pad = Math.max(12, strokeWidth + 4);
  const spanX = maxX - minX + pad * 2;
  const spanY = maxY - minY + pad * 2;
  const nextW = Math.max(24, Math.round(spanX));
  const nextH = Math.max(24, Math.round(spanY));
  const nextX = Math.round(minX - pad - Math.max(0, (nextW - spanX) / 2));
  const nextY = Math.round(minY - pad - Math.max(0, (nextH - spanY) / 2));

  return {
    x: nextX,
    y: nextY,
    width: nextW,
    height: nextH,
    points: canvasPts.map((p) => ({
      x: Number(((p.x - nextX) / nextW).toFixed(4)),
      y: Number(((p.y - nextY) / nextH).toFixed(4)),
    })),
  };
}

export function LineCanvas({ layer, resolveColor }: LayerRenderProps) {
  const selectedLayerId = useImageEditorStore((s) => s.selectedLayerId);
  const selectedLayerIds = useImageEditorStore((s) => s.selectedLayerIds);
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const updateLayer = useImageEditorStore((s) => s.updateLayer);
  const updateLayerTransient = useImageEditorStore(
    (s) => s.updateLayerTransient
  );
  const { getViewport } = useReactFlow();

  const [axisSnapGuides, setAxisSnapGuides] = useState<{
    x?: number;
    y?: number;
  } | null>(null);

  const isSelected =
    selectedLayerIds.length <= 1 && selectedLayerId === layer.id;
  const strokeColor = resolveColor(layer.color, "#ffffff");
  const shadowColor = layer.shadow_color
    ? resolveColor(layer.shadow_color, "rgba(0,0,0,0.5)")
    : undefined;

  const w = Math.max(1, layer.width || 1);
  const h = Math.max(1, layer.height || 1);
  const lineCap = (layer.line_cap || "round") as "round" | "butt" | "square";

  const geom = useMemo(() => computeLineGeometry(layer), [layer]);
  const dashArray = getSvgDashArray(
    layer.dash_style,
    geom.strokeWidth,
    lineCap
  );

  const showHandles = isSelected && !layer.locked;

  const toCanvasPts = (): Point[] =>
    geom.pts.map((p) => ({ x: layer.x + p.x, y: layer.y + p.y }));

  const beginVertexDrag = (
    initialCanvasPts: Point[],
    vertexIndex: number,
    e: React.PointerEvent
  ) => {
    e.stopPropagation();
    e.preventDefault();
    beginAction();

    const originPt = { ...initialCanvasPts[vertexIndex] };
    const startMouseX = e.clientX;
    const startMouseY = e.clientY;
    const zoom = getViewport().zoom || 1;
    const rad = -((layer.rotation || 0) * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);
    const settings = useEditorSettingsStore.getState().values;
    const snapDist =
      Math.max(1, Math.min(32, settings.guideSnapDistance || 6)) / zoom;

    const onPointerMove = (moveEvt: PointerEvent) => {
      const rawDx = (moveEvt.clientX - startMouseX) / zoom;
      const rawDy = (moveEvt.clientY - startMouseY) / zoom;
      const dx = layer.rotation ? rawDx * cosR - rawDy * sinR : rawDx;
      const dy = layer.rotation ? rawDx * sinR + rawDy * cosR : rawDy;

      let movedPt = { x: originPt.x + dx, y: originPt.y + dy };
      const refIdx = vertexIndex > 0 ? vertexIndex - 1 : 1;
      const refPt = initialCanvasPts[refIdx];

      if (moveEvt.shiftKey && refPt) {
        const vx = movedPt.x - refPt.x;
        const vy = movedPt.y - refPt.y;
        const len = Math.hypot(vx, vy);
        const snapAngle =
          Math.round(Math.atan2(vy, vx) / (Math.PI / 4)) * (Math.PI / 4);
        movedPt = {
          x: refPt.x + len * Math.cos(snapAngle),
          y: refPt.y + len * Math.sin(snapAngle),
        };
      }

      let snappedCanvasX: number | undefined;
      let snappedCanvasY: number | undefined;

      // Axis inference snapping against neighboring vertices (hold Alt to disable)
      if (!moveEvt.altKey) {
        if (settings.imageSnapMode === "smart") {
          for (let j = 0; j < initialCanvasPts.length; j++) {
            if (j === vertexIndex) continue;
            const neighbor = initialCanvasPts[j];
            if (
              snappedCanvasX === undefined &&
              Math.abs(movedPt.x - neighbor.x) <= snapDist
            ) {
              movedPt.x = neighbor.x;
              snappedCanvasX = neighbor.x;
            }
            if (
              snappedCanvasY === undefined &&
              Math.abs(movedPt.y - neighbor.y) <= snapDist
            ) {
              movedPt.y = neighbor.y;
              snappedCanvasY = neighbor.y;
            }
          }
        } else if (settings.imageSnapMode === "grid") {
          const gridStep = Math.max(1, settings.snapDistance || 18);
          movedPt.x = snapToStep(movedPt.x, gridStep);
          movedPt.y = snapToStep(movedPt.y, gridStep);
        }
      }

      const nextPts = initialCanvasPts.map((pt, idx) =>
        idx === vertexIndex ? movedPt : pt
      );
      const patch = normalizeLinePointsUpdate(nextPts, geom.strokeWidth);

      setAxisSnapGuides(
        snappedCanvasX !== undefined || snappedCanvasY !== undefined
          ? {
              x:
                snappedCanvasX !== undefined
                  ? snappedCanvasX - patch.x
                  : undefined,
              y:
                snappedCanvasY !== undefined
                  ? snappedCanvasY - patch.y
                  : undefined,
            }
          : null
      );

      updateLayerTransient(layer.id, patch);
    };

    const onPointerUp = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      setAxisSnapGuides(null);
      endAction();
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  const handleMidpointPointerDown = (
    segIndex: number,
    midpoint: Point,
    e: React.PointerEvent
  ) => {
    const canvasPts = toCanvasPts();
    const inserted = { x: layer.x + midpoint.x, y: layer.y + midpoint.y };
    const nextPts = [
      ...canvasPts.slice(0, segIndex + 1),
      inserted,
      ...canvasPts.slice(segIndex + 1),
    ];
    updateLayerTransient(
      layer.id,
      normalizeLinePointsUpdate(nextPts, geom.strokeWidth)
    );
    beginVertexDrag(nextPts, segIndex + 1, e);
  };

  const handleRemoveVertex = (vertexIndex: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (geom.lineType !== "freeform" || geom.pts.length <= 2) return;
    const canvasPts = toCanvasPts().filter((_, idx) => idx !== vertexIndex);
    updateLayer(
      layer.id,
      normalizeLinePointsUpdate(canvasPts, geom.strokeWidth)
    );
  };

  const handleCurveHandlePointerDown = (e: React.PointerEvent) => {
    if (!geom.controlPoint || geom.pts.length < 2) return;
    e.stopPropagation();
    e.preventDefault();
    beginAction();

    const p0 = geom.pts[0];
    const p1 = geom.pts[geom.pts.length - 1];
    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= 1e-6) {
      endAction();
      return;
    }

    const nx = -dy / dist;
    const ny = dx / dist;
    const midX = (p0.x + p1.x) / 2;
    const midY = (p0.y + p1.y) / 2;
    const startCtrl = { ...geom.controlPoint };
    const startMouseX = e.clientX;
    const startMouseY = e.clientY;
    const zoom = getViewport().zoom || 1;
    const rad = -((layer.rotation || 0) * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);

    const onPointerMove = (moveEvt: PointerEvent) => {
      const rawDx = (moveEvt.clientX - startMouseX) / zoom;
      const rawDy = (moveEvt.clientY - startMouseY) / zoom;
      const moveDx = layer.rotation ? rawDx * cosR - rawDy * sinR : rawDx;
      const moveDy = layer.rotation ? rawDx * sinR + rawDy * cosR : rawDy;

      const curX = startCtrl.x + moveDx;
      const curY = startCtrl.y + moveDy;
      const bend = (curX - midX) * nx + (curY - midY) * ny;
      let nextCurve = (bend / (dist * 0.4)) * 100;
      nextCurve = Math.max(-100, Math.min(100, nextCurve));
      const snapped =
        !moveEvt.altKey && Math.abs(nextCurve) <= 3 ? 0 : Math.round(nextCurve);

      updateLayerTransient(layer.id, { curve: snapped });
    };

    const onPointerUp = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      endAction();
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  const handleElbowHandlePointerDown = (e: React.PointerEvent) => {
    if (!geom.controlPoint || geom.pts.length < 2) return;
    e.stopPropagation();
    e.preventDefault();
    beginAction();

    const p0 = geom.pts[0];
    const p1 = geom.pts[geom.pts.length - 1];
    const spanX = p1.x - p0.x;
    if (Math.abs(spanX) <= 1e-6) {
      endAction();
      return;
    }

    const startCtrl = { ...geom.controlPoint };
    const startMouseX = e.clientX;
    const startMouseY = e.clientY;
    const zoom = getViewport().zoom || 1;
    const rad = -((layer.rotation || 0) * Math.PI) / 180;
    const cosR = Math.cos(rad);
    const sinR = Math.sin(rad);

    const onPointerMove = (moveEvt: PointerEvent) => {
      const rawDx = (moveEvt.clientX - startMouseX) / zoom;
      const rawDy = (moveEvt.clientY - startMouseY) / zoom;
      const moveDx = layer.rotation ? rawDx * cosR - rawDy * sinR : rawDx;

      const curX = startCtrl.x + moveDx;
      const t = Math.max(0, Math.min(1, (curX - p0.x) / spanX));
      let nextOffset = (t - 0.5) * 200;
      nextOffset = Math.max(-100, Math.min(100, nextOffset));
      const snapped =
        !moveEvt.altKey && Math.abs(nextOffset) <= 3
          ? 0
          : Math.round(nextOffset);

      updateLayerTransient(layer.id, { curve: snapped });
    };

    const onPointerUp = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      endAction();
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  const midpoints =
    showHandles && geom.lineType === "freeform"
      ? geom.pts
          .slice(0, -1)
          .map((p, idx) => {
            const next = geom.pts[idx + 1];
            const segLen = Math.hypot(next.x - p.x, next.y - p.y);
            if (segLen < 26) return null;
            return {
              segIndex: idx,
              x: (p.x + next.x) / 2,
              y: (p.y + next.y) / 2,
            };
          })
          .filter(
            (m): m is { segIndex: number; x: number; y: number } => m !== null
          )
      : [];

  return (
    <div className="relative w-full h-full">
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-full overflow-visible block"
        style={{
          filter:
            (layer.shadow_blur || 0) > 0 || shadowColor
              ? `drop-shadow(0px 2px ${Math.max(
                  1,
                  Math.round((layer.shadow_blur || 6) / 2)
                )}px ${shadowColor || "rgba(0,0,0,0.5)"})`
              : undefined,
        }}
      >
        {/* Axis alignment guides while dragging */}
        {axisSnapGuides?.x !== undefined && (
          <line
            x1={axisSnapGuides.x}
            y1={-120}
            x2={axisSnapGuides.x}
            y2={h + 120}
            stroke="hsl(var(--foreground))"
            strokeWidth={1}
            strokeDasharray="4 3"
            opacity={0.8}
          />
        )}
        {axisSnapGuides?.y !== undefined && (
          <line
            x1={-120}
            y1={axisSnapGuides.y}
            x2={w + 120}
            y2={axisSnapGuides.y}
            stroke="hsl(var(--foreground))"
            strokeWidth={1}
            strokeDasharray="4 3"
            opacity={0.8}
          />
        )}

        {/* Construction cage / tangents while editing selected line */}
        {showHandles && geom.lineType === "curved" && geom.controlPoint && (
          <polyline
            points={`${geom.pts[0].x},${geom.pts[0].y} ${geom.controlPoint.x},${
              geom.controlPoint.y
            } ${geom.pts[geom.pts.length - 1].x},${
              geom.pts[geom.pts.length - 1].y
            }`}
            fill="none"
            stroke="hsl(var(--primary))"
            strokeWidth={1}
            strokeDasharray="3 3"
            opacity={0.45}
          />
        )}
        {showHandles &&
          geom.lineType === "freeform" &&
          layer.smooth !== false &&
          geom.pts.length >= 3 && (
            <polyline
              points={geom.pts.map((p) => `${p.x},${p.y}`).join(" ")}
              fill="none"
              stroke="currentColor"
              strokeWidth={1}
              strokeDasharray="3 3"
              opacity={0.25}
            />
          )}

        <path
          d={geom.svgPath}
          fill="none"
          stroke={strokeColor}
          strokeWidth={geom.strokeWidth}
          strokeLinecap={lineCap}
          strokeLinejoin="round"
          strokeDasharray={dashArray}
        />
        {markerElement(
          "start",
          geom.startTip,
          geom.startAngle,
          layer.start_cap,
          geom.strokeWidth,
          strokeColor
        )}
        {markerElement(
          "end",
          geom.endTip,
          geom.endAngle,
          layer.end_cap,
          geom.strokeWidth,
          strokeColor
        )}
      </svg>

      {showHandles && (
        <>
          {/* Segment midpoint '+' handles to add & pull new control points */}
          {midpoints.map((m) => (
            <div
              key={`mid-${m.segIndex}`}
              onPointerDown={(e) =>
                handleMidpointPointerDown(m.segIndex, { x: m.x, y: m.y }, e)
              }
              title="Drag to add and shape a new point"
              className="nodrag nopan touch-none absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-background/80 border border-primary/70 hover:bg-primary hover:scale-125 transition-transform cursor-copy z-20"
              style={{ left: m.x, top: m.y }}
            />
          ))}

          {/* Curve bend handle for curved lines */}
          {geom.lineType === "curved" && geom.controlPoint && (
            <div
              onPointerDown={handleCurveHandlePointerDown}
              title="Drag to bend curve (hold Alt to skip flat snap)"
              className="nodrag nopan touch-none absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rotate-45 bg-primary border-2 border-background shadow-sm cursor-grab active:cursor-grabbing z-30"
              style={{
                left: geom.controlPoint.x,
                top: geom.controlPoint.y,
              }}
            />
          )}

          {/* Elbow offset handle for right-angle elbow lines */}
          {geom.lineType === "elbow" && geom.controlPoint && (
            <div
              onPointerDown={handleElbowHandlePointerDown}
              title="Drag to shift elbow bend (hold Alt to skip center snap)"
              className="nodrag nopan touch-none absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rotate-45 bg-primary border-2 border-background shadow-sm cursor-ew-resize z-30"
              style={{
                left: geom.controlPoint.x,
                top: geom.controlPoint.y,
              }}
            />
          )}

          {/* Control point vertex handles */}
          {geom.pts.map((pt, idx) => (
            <div
              key={`pt-${idx}`}
              onPointerDown={(e) => beginVertexDrag(toCanvasPts(), idx, e)}
              onDoubleClick={(e) => handleRemoveVertex(idx, e)}
              title={
                geom.lineType === "freeform" && geom.pts.length > 2
                  ? "Drag to move (snaps to axes, Shift 45 deg, Alt free) · Double-click to remove"
                  : "Drag to move (snaps to axes, Shift 45 deg, Alt free)"
              }
              className="nodrag nopan touch-none absolute -translate-x-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-background border-2 border-primary shadow-sm cursor-grab active:cursor-grabbing z-30"
              style={{ left: pt.x, top: pt.y }}
            />
          ))}
        </>
      )}
    </div>
  );
}

export function LineSettings({ layer, onUpdate }: LayerInspectorProps) {
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const lineType = (layer.line_type || "straight").toLowerCase();
  const thickness = Math.min(40, Math.max(1, layer.stroke_width || 4));
  const curveVal = layer.curve ?? 35;
  const elbowVal = layer.curve ?? 0;

  const handleLineTypeChange = (nextType: string) => {
    const patch: Partial<Layer> = { line_type: nextType };
    if (nextType === "curved") {
      if ((layer.height || 0) < 60) patch.height = 80;
      if (layer.curve === undefined) patch.curve = 35;
      if (!layer.points || layer.points.length > 2) {
        patch.points = [
          { x: 0.05, y: 0.7 },
          { x: 0.95, y: 0.3 },
        ];
      }
    } else if (nextType === "elbow") {
      if ((layer.height || 0) < 60) patch.height = 80;
      patch.curve = 0;
      if (!layer.points || layer.points.length > 2) {
        patch.points = [
          { x: 0.05, y: 0.2 },
          { x: 0.95, y: 0.8 },
        ];
      }
    } else if (nextType === "straight") {
      patch.points = [
        layer.points?.[0] || { x: 0.05, y: 0.5 },
        layer.points?.[layer.points.length - 1] || { x: 0.95, y: 0.5 },
      ];
    } else if (
      nextType === "freeform" &&
      (!layer.points || layer.points.length < 3)
    ) {
      if ((layer.height || 0) < 60) patch.height = 80;
      patch.points = [
        { x: 0.05, y: 0.6 },
        { x: 0.5, y: 0.25 },
        { x: 0.95, y: 0.6 },
      ];
    }
    onUpdate(patch);
  };

  const handleAddControlPoint = () => {
    const w = Math.max(1, layer.width || 1);
    const h = Math.max(1, layer.height || 1);
    const curPts = (
      layer.points && layer.points.length >= 2
        ? layer.points
        : [
            { x: 0.05, y: 0.6 },
            { x: 0.5, y: 0.25 },
            { x: 0.95, y: 0.6 },
          ]
    ).map((p) => ({ x: layer.x + p.x * w, y: layer.y + p.y * h }));

    let longestIdx = 0;
    let longestLen = -1;
    for (let i = 0; i < curPts.length - 1; i++) {
      const len = Math.hypot(
        curPts[i + 1].x - curPts[i].x,
        curPts[i + 1].y - curPts[i].y
      );
      if (len > longestLen) {
        longestLen = len;
        longestIdx = i;
      }
    }

    const a = curPts[longestIdx];
    const b = curPts[longestIdx + 1];
    const inserted = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const nextCanvasPts = [
      ...curPts.slice(0, longestIdx + 1),
      inserted,
      ...curPts.slice(longestIdx + 1),
    ];
    onUpdate(normalizeLinePointsUpdate(nextCanvasPts, thickness));
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Line Type</Label>
        <Select value={lineType} onValueChange={handleLineTypeChange}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="straight">Straight</SelectItem>
            <SelectItem value="curved">Curved</SelectItem>
            <SelectItem value="elbow">Elbow (Right-Angle)</SelectItem>
            <SelectItem value="freeform">Freeform</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {lineType === "freeform" && (
        <div className="space-y-2.5 p-3 rounded-lg border border-border/50 bg-muted/20">
          <div className="flex items-center justify-between gap-2">
            <div>
              <Label className="text-xs font-medium text-foreground">
                Smooth Spline
              </Label>
              <div className="text-[11px] text-muted-foreground">
                Round bends through control points
              </div>
            </div>
            <Switch
              checked={layer.smooth !== false}
              onCheckedChange={(smooth) => onUpdate({ smooth })}
            />
          </div>

          <div className="flex items-center gap-2 pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="flex-1 h-7 text-xs"
              onClick={handleAddControlPoint}
            >
              Add point
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs px-2.5"
              onClick={() =>
                onUpdate({
                  points: [
                    { x: 0.05, y: 0.6 },
                    { x: 0.5, y: 0.25 },
                    { x: 0.95, y: 0.6 },
                  ],
                })
              }
            >
              Reset
            </Button>
          </div>

          <div className="text-[11px] text-muted-foreground leading-relaxed">
            Drag points to shape (auto-snaps to axes). Drag segment midpoints to
            insert points, or double-click a point to remove it.
          </div>
        </div>
      )}

      {lineType === "curved" && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Curve</Label>
            <span className="text-xs text-muted-foreground font-mono">
              {curveVal}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={-100}
              max={100}
              step={5}
              value={curveVal}
              onPointerDown={beginAction}
              onPointerUp={endAction}
              onPointerCancel={endAction}
              onChange={(e) =>
                onUpdate({ curve: parseInt(e.target.value, 10) || 0 })
              }
              className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
            />
            <NumberInput
              min={-100}
              max={100}
              value={curveVal}
              onChange={(val) => onUpdate({ curve: val })}
              className="w-16 h-8 text-xs font-mono text-center"
            />
          </div>
        </div>
      )}

      {lineType === "elbow" && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">
              Elbow Offset
            </Label>
            <span className="text-xs text-muted-foreground font-mono">
              {elbowVal}%
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={-100}
              max={100}
              step={5}
              value={elbowVal}
              onPointerDown={beginAction}
              onPointerUp={endAction}
              onPointerCancel={endAction}
              onChange={(e) =>
                onUpdate({ curve: parseInt(e.target.value, 10) || 0 })
              }
              className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
            />
            <NumberInput
              min={-100}
              max={100}
              value={elbowVal}
              onChange={(val) => onUpdate({ curve: val })}
              className="w-16 h-8 text-xs font-mono text-center"
            />
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Color</Label>
        <ColorInput
          value={layer.color || "#ffffff"}
          onChange={(color) => onUpdate({ color })}
          placeholder="#ffffff"
        />
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">Thickness</Label>
          <span className="text-xs text-muted-foreground font-mono">
            {thickness}px
          </span>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="range"
            min={1}
            max={40}
            step={1}
            value={thickness}
            onPointerDown={beginAction}
            onPointerUp={endAction}
            onPointerCancel={endAction}
            onChange={(e) =>
              onUpdate({ stroke_width: parseInt(e.target.value, 10) || 1 })
            }
            className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
          />
          <NumberInput
            min={1}
            max={40}
            value={thickness}
            onChange={(val) => onUpdate({ stroke_width: val })}
            className="w-16 h-8 text-xs font-mono text-center"
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Line Style</Label>
        <Select
          value={layer.dash_style || "solid"}
          onValueChange={(dash_style) => onUpdate({ dash_style })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="solid">Solid</SelectItem>
            <SelectItem value="dashed">Dashed</SelectItem>
            <SelectItem value="dotted">Dotted</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Start Marker</Label>
          <Select
            value={layer.start_cap || "none"}
            onValueChange={(start_cap) => onUpdate({ start_cap })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              <SelectItem value="arrow">Arrow</SelectItem>
              <SelectItem value="circle">Circle</SelectItem>
              <SelectItem value="diamond">Diamond</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">End Marker</Label>
          <Select
            value={layer.end_cap || "none"}
            onValueChange={(end_cap) => onUpdate({ end_cap })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">None</SelectItem>
              <SelectItem value="arrow">Arrow</SelectItem>
              <SelectItem value="circle">Circle</SelectItem>
              <SelectItem value="diamond">Diamond</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
}

export function LineAdvancedSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Line Cap</Label>
        <Select
          value={layer.line_cap || "round"}
          onValueChange={(line_cap) => onUpdate({ line_cap })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="round">Round</SelectItem>
            <SelectItem value="butt">Flat</SelectItem>
            <SelectItem value="square">Square</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <ShadowControls layer={layer} onUpdate={onUpdate} />
    </div>
  );
}

export const lineLayerDefinition: LayerDefinition = {
  type: "line",
  meta: {
    title: "Line Layer",
    description:
      "Straight, curved, elbow, or freeform vector line shaped by control points.",
    docsPage: `${env.NEXT_PUBLIC_DOCS_LINK}/reference/image-templates#line`,
  },
  defaultFieldName: "line_color",
  getVisual: () => ({ icon: MinusIcon, color: "#0ea5e9" }),
  getSubtitle: (layer: Layer) => {
    const kind = (layer.line_type || "straight").toLowerCase();
    const label = kind.charAt(0).toUpperCase() + kind.slice(1);
    return `${label} · ${layer.stroke_width || 4}px`;
  },
  presets: [
    {
      id: "line",
      section: "Elements",
      title: "Line",
      description:
        "Straight, curved, elbow, or spline line with axis snapping.",
      icon: MinusIcon,
      color: "#0ea5e9",
      create: ({ x, y }) => ({
        name: "Line",
        type: "line",
        line_type: "straight",
        color: "#ffffff",
        stroke_width: 4,
        line_cap: "round",
        dash_style: "solid",
        start_cap: "none",
        end_cap: "none",
        smooth: true,
        freeform: true,
        x,
        y,
        width: 260,
        height: 32,
        points: [
          { x: 0.04, y: 0.5 },
          { x: 0.96, y: 0.5 },
        ],
      }),
    },
  ],
  CanvasComponent: LineCanvas,
  SettingsComponent: LineSettings,
  AdvancedSettingsComponent: LineAdvancedSettings,
};
