import React, { useCallback, useEffect, useRef, useState } from "react";
import { useReactFlow, useViewport, Viewport } from "@xyflow/react";
import { useImageEditorStore } from "@/lib/image/state";
import { Point } from "@/lib/types/image.gen";
import { interpolateTemplate } from "@/lib/image/interpolate";
import { cn } from "@/lib/utils";
import {
  DrawBrushType,
  computeStrokeOutline,
  getBrushPreset,
  normalizeBrushType,
  renderDrawStrokeSvg,
} from "@/lib/image/drawBrushes";
import {
  StrokeInput,
  denormalizeDrawStrokes,
  normalizeStrokesToLayerBox,
  simplifyPoints,
} from "@/lib/image/vectorPath";
import ImageDrawPopout from "./ImageDrawPopout";

function distPointToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(p.x - a.x, p.y - a.y);
  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq)
  );
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function strokeHitsPoint(
  stroke: StrokeInput,
  pt: Point,
  eraserRadius: number
): boolean {
  const threshold = eraserRadius + (stroke.stroke_width || 4) * 0.5;
  if (stroke.points.length === 0) return false;
  if (stroke.points.length === 1) {
    return (
      Math.hypot(pt.x - stroke.points[0].x, pt.y - stroke.points[0].y) <=
      threshold
    );
  }
  for (let i = 1; i < stroke.points.length; i++) {
    if (
      distPointToSegment(pt, stroke.points[i - 1], stroke.points[i]) <= threshold
    ) {
      return true;
    }
  }
  return false;
}

interface ImageDrawOverlayProps {
  isPanning?: boolean;
  onTogglePan?: () => void;
  onResumeDraw?: () => void;
  commitRef?: React.MutableRefObject<(() => void) | null>;
}

export default function ImageDrawOverlay({
  isPanning = false,
  onTogglePan,
  onResumeDraw,
  commitRef,
}: ImageDrawOverlayProps) {
  const drawSession = useImageEditorStore((s) => s.drawSession);
  const template = useImageEditorStore((s) => s.template);
  const updateDrawSession = useImageEditorStore((s) => s.updateDrawSession);
  const commitDrawSession = useImageEditorStore((s) => s.commitDrawSession);
  const stopDrawMode = useImageEditorStore((s) => s.stopDrawMode);

  const { screenToFlowPosition, getViewport, setViewport } = useReactFlow();
  const viewport = useViewport();

  const [strokes, setStrokes] = useState<StrokeInput[]>([]);
  const [undoStack, setUndoStack] = useState<StrokeInput[][]>([]);
  const [redoStack, setRedoStack] = useState<StrokeInput[][]>([]);
  const [activeStroke, setActiveStroke] = useState<StrokeInput | null>(null);
  const [cursorFlowPos, setCursorFlowPos] = useState<Point | null>(null);
  const [isMiddlePanning, setIsMiddlePanning] = useState(false);
  const [, setPhotoTick] = useState(0);

  const strokesRef = useRef<StrokeInput[]>([]);
  strokesRef.current = strokes;

  const captureRef = useRef<HTMLDivElement>(null);
  const isDrawingRef = useRef(false);
  const isErasingRef = useRef(false);
  const eraseSnapshotRef = useRef<StrokeInput[] | null>(null);
  const activeStrokeRef = useRef<StrokeInput | null>(null);
  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    vp: Viewport;
  } | null>(null);

  useEffect(() => {
    const onPhotoColors = () => setPhotoTick((t) => t + 1);
    window.addEventListener("photo-colors-ready", onPhotoColors);
    return () =>
      window.removeEventListener("photo-colors-ready", onPhotoColors);
  }, []);

  const resolveColor = useCallback(
    (colorVal?: string, defaultVal = "#ffffff"): string => {
      if (!colorVal) return defaultVal;
      const context = {
        ...(template.sample_data || {}),
        _layers: template.data?.layers || [],
      };
      const interpolated = interpolateTemplate(colorVal, context);
      if (interpolated && !interpolated.startsWith("{{")) {
        return interpolated;
      }
      if (defaultVal && !defaultVal.startsWith("{{")) {
        return defaultVal;
      }
      if (
        colorVal.includes(".average") ||
        colorVal.includes(".dominant") ||
        colorVal.includes("photo.")
      ) {
        return colorVal.includes(".dominant") ? "#f26522" : "#e65100";
      }
      return "#ffffff";
    },
    [template.sample_data, template.data?.layers]
  );

  const syncStrokes = useCallback(
    (next: StrokeInput[]) => {
      strokesRef.current = next;
      setStrokes(next);
      updateDrawSession({ draftStrokes: next });
    },
    [updateDrawSession]
  );

  useEffect(() => {
    if (!drawSession.active) {
      strokesRef.current = [];
      setStrokes([]);
      setUndoStack([]);
      setRedoStack([]);
      setActiveStroke(null);
      setCursorFlowPos(null);
      activeStrokeRef.current = null;
      isDrawingRef.current = false;
      isErasingRef.current = false;
      eraseSnapshotRef.current = null;
      return;
    }

    if (drawSession.targetLayerId) {
      const targetLayer = useImageEditorStore
        .getState()
        .template.data.layers.find((l) => l.id === drawSession.targetLayerId);
      if (targetLayer && targetLayer.type === "draw") {
        const initial = denormalizeDrawStrokes(targetLayer);
        syncStrokes(initial);
        setUndoStack([]);
        setRedoStack([]);
        return;
      }
    }
    syncStrokes([]);
    setUndoStack([]);
    setRedoStack([]);
  }, [drawSession.active, drawSession.targetLayerId, syncStrokes]);

  const toCanvasPoint = useCallback(
    (clientX: number, clientY: number): Point => {
      return screenToFlowPosition({ x: clientX, y: clientY });
    },
    [screenToFlowPosition]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((r) => [...r, strokesRef.current]);
    syncStrokes(previous);
  }, [undoStack, syncStrokes]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((u) => [...u, strokesRef.current]);
    syncStrokes(next);
  }, [redoStack, syncStrokes]);

  const handleClear = useCallback(() => {
    if (strokesRef.current.length === 0) return;
    setUndoStack((prev) => [...prev, strokesRef.current]);
    setRedoStack([]);
    syncStrokes([]);
  }, [syncStrokes]);

  const handleCommit = useCallback(() => {
    updateDrawSession({ draftStrokes: strokesRef.current });
    commitDrawSession();
  }, [updateDrawSession, commitDrawSession]);

  useEffect(() => {
    if (!commitRef) return;
    commitRef.current = drawSession.active ? handleCommit : null;
    return () => {
      commitRef.current = null;
    };
  }, [commitRef, drawSession.active, handleCommit]);

  useEffect(() => {
    const el = captureRef.current;
    if (!drawSession.active || !el) return;

    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const rect = el.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;
      const vp = getViewport();
      const zoomFactor = Math.exp(-e.deltaY * 0.0015);
      const nextZoom = Math.min(3, Math.max(0.1, vp.zoom * zoomFactor));
      const nextX = mouseX - ((mouseX - vp.x) / vp.zoom) * nextZoom;
      const nextY = mouseY - ((mouseY - vp.y) / vp.zoom) * nextZoom;
      setViewport({ x: nextX, y: nextY, zoom: nextZoom });
    };

    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [drawSession.active, isPanning, getViewport, setViewport]);

  useEffect(() => {
    if (!drawSession.active) return;

    function onKeyDown(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      const inInput =
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.isContentEditable);
      if (e.key === "Escape") {
        e.preventDefault();
        stopDrawMode();
        return;
      }
      if (e.key === "Enter" && !inInput) {
        e.preventDefault();
        handleCommit();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        handleRedo();
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawSession.active, stopDrawMode, handleCommit, handleUndo, handleRedo]);

  if (!drawSession.active) return null;

  const eraseAt = (pt: Point) => {
    const radius = Math.max(6, drawSession.strokeWidth * 0.75) / (viewport.zoom || 1);
    const current = strokesRef.current;
    const filtered = current.filter((s) => !strokeHitsPoint(s, pt, radius));
    if (filtered.length !== current.length) {
      if (!eraseSnapshotRef.current) {
        eraseSnapshotRef.current = current;
      }
      syncStrokes(filtered);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button === 1) {
      e.stopPropagation();
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      panStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        vp: getViewport(),
      };
      setIsMiddlePanning(true);
      return;
    }

    if (isPanning) return;
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const rawPt = toCanvasPoint(e.clientX, e.clientY);
    const pt: Point = {
      ...rawPt,
      p: e.pointerType === "mouse" ? 0.5 : e.pressure || 0.5,
    };
    setCursorFlowPos(pt);

    if (drawSession.tool === "eraser") {
      isErasingRef.current = true;
      eraseSnapshotRef.current = null;
      eraseAt(pt);
      return;
    }

    const isStraight = drawSession.straightLine || e.shiftKey;
    const brush: DrawBrushType = drawSession.brushType || "pen";
    const stroke: StrokeInput = {
      points: isStraight ? [pt, pt] : [pt],
      color: drawSession.color,
      stroke_width: drawSession.strokeWidth,
      dash_style: getBrushPreset(brush).supportsDash
        ? drawSession.dashStyle
        : "solid",
      brush_type: brush,
      opacity: drawSession.opacity,
    };
    isDrawingRef.current = true;
    activeStrokeRef.current = stroke;
    setActiveStroke(stroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (panStartRef.current) {
      e.stopPropagation();
      const { clientX, clientY, vp } = panStartRef.current;
      setViewport({
        x: vp.x + (e.clientX - clientX),
        y: vp.y + (e.clientY - clientY),
        zoom: vp.zoom,
      });
      return;
    }

    if (isPanning) return;

    const pt = toCanvasPoint(e.clientX, e.clientY);
    setCursorFlowPos(pt);

    if (isErasingRef.current) {
      e.stopPropagation();
      eraseAt(pt);
      return;
    }

    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    e.stopPropagation();
    const cur = activeStrokeRef.current;

    if (drawSession.straightLine || e.shiftKey) {
      const start = cur.points[0];
      let end: Point = {
        ...pt,
        p: e.pointerType === "mouse" ? 0.5 : e.pressure || 0.5,
      };
      if (e.shiftKey) {
        const dx = pt.x - start.x;
        const dy = pt.y - start.y;
        const len = Math.hypot(dx, dy);
        const angle =
          Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        end = {
          x: start.x + len * Math.cos(angle),
          y: start.y + len * Math.sin(angle),
          p: end.p,
        };
      }
      const next = { ...cur, points: [start, end] };
      activeStrokeRef.current = next;
      setActiveStroke(next);
      return;
    }

    const coalesced = e.nativeEvent.getCoalescedEvents?.() || [e.nativeEvent];
    const minDist = Math.max(0.8, 1.2 / (viewport.zoom || 1));
    let nextPts = cur.points;
    let changed = false;

    for (const evt of coalesced) {
      const cPt = toCanvasPoint(evt.clientX, evt.clientY);
      const last = nextPts[nextPts.length - 1];
      if (Math.hypot(cPt.x - last.x, cPt.y - last.y) < minDist) {
        continue;
      }
      if (!changed) {
        nextPts = [...nextPts];
        changed = true;
      }
      nextPts.push({
        ...cPt,
        p: evt.pointerType === "mouse" ? 0.5 : evt.pressure || 0.5,
      });
    }

    if (!changed) return;
    const next = { ...cur, points: nextPts };
    activeStrokeRef.current = next;
    setActiveStroke(next);
  };

  const finishPointer = () => {
    if (panStartRef.current) {
      panStartRef.current = null;
      setIsMiddlePanning(false);
      return;
    }

    if (isErasingRef.current) {
      isErasingRef.current = false;
      if (eraseSnapshotRef.current) {
        const snap = eraseSnapshotRef.current;
        eraseSnapshotRef.current = null;
        setUndoStack((prev) => [...prev, snap]);
        setRedoStack([]);
      }
      return;
    }

    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    isDrawingRef.current = false;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setActiveStroke(null);

    const brush = normalizeBrushType(finished.brush_type);
    const sw = finished.stroke_width || 4;
    const isDashed =
      finished.dash_style && finished.dash_style.toLowerCase() !== "solid";
    const outline =
      !isDashed && finished.points.length >= 2
        ? computeStrokeOutline(finished.points, brush, sw)
        : undefined;

    const simplified =
      !drawSession.straightLine && finished.points.length > 2
        ? simplifyPoints(finished.points, 0.8)
        : finished.points;

    const prevStrokes = strokesRef.current;
    const nextStrokes = [
      ...prevStrokes,
      {
        ...finished,
        points: simplified,
        ...(outline && outline.length >= 3 ? { outline } : {}),
      },
    ];
    setUndoStack((prev) => [...prev, prevStrokes]);
    setRedoStack([]);
    syncStrokes(nextStrokes);
  };

  const renderedStrokes = activeStroke ? [...strokes, activeStroke] : strokes;
  const eraserRadius =
    Math.max(6, drawSession.strokeWidth * 0.75) / (viewport.zoom || 1);

  return (
    <div className="pointer-events-none absolute inset-0 z-20 select-none">
      <div
        ref={captureRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishPointer}
        onPointerCancel={finishPointer}
        onPointerLeave={() => setCursorFlowPos(null)}
        className={cn(
          "absolute inset-0 touch-none",
          isPanning
            ? "pointer-events-none cursor-grab"
            : isMiddlePanning
            ? "pointer-events-auto cursor-grabbing"
            : "pointer-events-auto cursor-crosshair"
        )}
      >
        <svg className="w-full h-full overflow-visible pointer-events-none">
          <g
            transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}
          >
            {renderedStrokes.map((s, idx) =>
              renderDrawStrokeSvg({
                key: idx,
                points: s.points,
                outline: s.outline,
                color: resolveColor(s.color, "#ffffff"),
                strokeWidth: s.stroke_width || 4,
                dashStyle: s.dash_style,
                brushType: s.brush_type,
                opacity: s.opacity,
                smooth: drawSession.smooth,
              })
            )}
            {!isPanning && drawSession.tool === "eraser" && cursorFlowPos && (
              <circle
                cx={cursorFlowPos.x}
                cy={cursorFlowPos.y}
                r={eraserRadius}
                fill="none"
                stroke="#f472b6"
                strokeWidth={1.5 / (viewport.zoom || 1)}
                strokeDasharray={`${3 / (viewport.zoom || 1)} ${
                  3 / (viewport.zoom || 1)
                }`}
              />
            )}
          </g>
        </svg>
      </div>

      <ImageDrawPopout
        strokeCount={strokes.length}
        canUndo={undoStack.length > 0}
        canRedo={redoStack.length > 0}
        isPanning={isPanning}
        onTogglePan={onTogglePan}
        onResumeDraw={onResumeDraw}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClear={handleClear}
        onCancel={stopDrawMode}
        onDone={handleCommit}
      />
    </div>
  );
}
