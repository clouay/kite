import React, { useCallback, useEffect, useRef, useState } from "react";
import { useReactFlow, useViewport } from "@xyflow/react";
import { useImageEditorStore } from "@/lib/image/state";
import { Point } from "@/lib/types/image.gen";
import {
  buildSmoothSvgPath,
  denormalizeDrawStrokes,
  getSvgDashArray,
  normalizeStrokesToLayerBox,
  simplifyPoints,
} from "@/lib/image/vectorPath";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface DraftStroke {
  points: Point[];
  color: string;
  stroke_width: number;
  dash_style: "solid" | "dashed" | "dotted";
}

export default function ImageDrawOverlay() {
  const drawSession = useImageEditorStore((s) => s.drawSession);
  const template = useImageEditorStore((s) => s.template);
  const addLayer = useImageEditorStore((s) => s.addLayer);
  const updateLayer = useImageEditorStore((s) => s.updateLayer);
  const setSelectedLayerId = useImageEditorStore((s) => s.setSelectedLayerId);
  const updateDrawSession = useImageEditorStore((s) => s.updateDrawSession);
  const stopDrawMode = useImageEditorStore((s) => s.stopDrawMode);

  const { screenToFlowPosition } = useReactFlow();
  const viewport = useViewport();

  const [draftStrokes, setDraftStrokes] = useState<DraftStroke[]>([]);
  const [activeStroke, setActiveStroke] = useState<DraftStroke | null>(null);
  const isDrawingRef = useRef(false);
  const activeStrokeRef = useRef<DraftStroke | null>(null);

  useEffect(() => {
    if (!drawSession.active) {
      setDraftStrokes([]);
      setActiveStroke(null);
      activeStrokeRef.current = null;
      isDrawingRef.current = false;
    }
  }, [drawSession.active]);

  const toCanvasPoint = useCallback(
    (clientX: number, clientY: number): Point => {
      return screenToFlowPosition({ x: clientX, y: clientY });
    },
    [screenToFlowPosition]
  );

  const handleCommit = useCallback(() => {
    if (draftStrokes.length === 0) {
      stopDrawMode();
      return;
    }

    if (drawSession.targetLayerId) {
      const targetLayer = template.data.layers.find(
        (l) => l.id === drawSession.targetLayerId
      );
      if (targetLayer && targetLayer.type === "draw") {
        const combined = [
          ...denormalizeDrawStrokes(targetLayer),
          ...draftStrokes,
        ];
        const box = normalizeStrokesToLayerBox(combined);
        if (box) {
          updateLayer(targetLayer.id, {
            rotation: 0,
            x: box.x,
            y: box.y,
            width: box.width,
            height: box.height,
            strokes: box.strokes,
            smooth: drawSession.smooth,
          });
          setSelectedLayerId(targetLayer.id);
          stopDrawMode();
          return;
        }
      }
    }

    const box = normalizeStrokesToLayerBox(draftStrokes);
    if (box) {
      addLayer({
        name: "Drawing",
        type: "draw",
        color: drawSession.color,
        stroke_width: drawSession.strokeWidth,
        line_cap: "round",
        dash_style: drawSession.dashStyle,
        smooth: drawSession.smooth,
        freeform: true,
        x: box.x,
        y: box.y,
        width: box.width,
        height: box.height,
        strokes: box.strokes,
      });
    }
    stopDrawMode();
  }, [
    draftStrokes,
    drawSession,
    template.data.layers,
    addLayer,
    updateLayer,
    setSelectedLayerId,
    stopDrawMode,
  ]);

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
        setDraftStrokes((prev) => prev.slice(0, -1));
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawSession.active, stopDrawMode, handleCommit]);

  if (!drawSession.active) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);

    const pt = toCanvasPoint(e.clientX, e.clientY);
    const stroke: DraftStroke = {
      points: drawSession.tool === "line" ? [pt, pt] : [pt],
      color: drawSession.color,
      stroke_width: drawSession.strokeWidth,
      dash_style: drawSession.dashStyle,
    };
    isDrawingRef.current = true;
    activeStrokeRef.current = stroke;
    setActiveStroke(stroke);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    e.stopPropagation();
    const pt = toCanvasPoint(e.clientX, e.clientY);
    const cur = activeStrokeRef.current;

    if (drawSession.tool === "line") {
      const start = cur.points[0];
      let end = pt;
      if (e.shiftKey) {
        const dx = pt.x - start.x;
        const dy = pt.y - start.y;
        const len = Math.hypot(dx, dy);
        const angle =
          Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4);
        end = {
          x: start.x + len * Math.cos(angle),
          y: start.y + len * Math.sin(angle),
        };
      }
      const next = { ...cur, points: [start, end] };
      activeStrokeRef.current = next;
      setActiveStroke(next);
      return;
    }

    const last = cur.points[cur.points.length - 1];
    const minDist = Math.max(1.5, 2 / (viewport.zoom || 1));
    if (Math.hypot(pt.x - last.x, pt.y - last.y) < minDist) {
      return;
    }
    const next = { ...cur, points: [...cur.points, pt] };
    activeStrokeRef.current = next;
    setActiveStroke(next);
  };

  const finishStroke = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    isDrawingRef.current = false;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    setActiveStroke(null);

    const simplified =
      drawSession.tool === "freehand" && finished.points.length > 2
        ? simplifyPoints(finished.points, 1.2)
        : finished.points;

    setDraftStrokes((prev) => [...prev, { ...finished, points: simplified }]);
  };

  const renderedStrokes = activeStroke
    ? [...draftStrokes, activeStroke]
    : draftStrokes;

  return (
    <div className="absolute inset-0 z-40 pointer-events-auto select-none">
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        className="absolute inset-0 cursor-crosshair touch-none"
      >
        <svg className="w-full h-full overflow-visible pointer-events-none">
          <g
            transform={`translate(${viewport.x}, ${viewport.y}) scale(${viewport.zoom})`}
          >
            {renderedStrokes.map((s, idx) => {
              const dash = getSvgDashArray(s.dash_style, s.stroke_width, "round");
              if (s.points.length === 1) {
                return (
                  <circle
                    key={idx}
                    cx={s.points[0].x}
                    cy={s.points[0].y}
                    r={s.stroke_width / 2}
                    fill={s.color}
                  />
                );
              }
              return (
                <path
                  key={idx}
                  d={buildSmoothSvgPath(s.points, drawSession.smooth)}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={s.stroke_width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={dash}
                />
              );
            })}
          </g>
        </svg>
      </div>

      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute top-3 left-1/2 -translate-x-1/2 z-50 bg-popover text-popover-foreground border border-border rounded-lg shadow-md px-3 py-1.5 flex items-center gap-2.5 flex-wrap max-w-[calc(100%-24px)]"
      >
        <div className="flex items-center rounded-md border border-border overflow-hidden">
          <button
            type="button"
            onClick={() => updateDrawSession({ tool: "freehand" })}
            className={`px-2 py-1 text-xs cursor-pointer ${
              drawSession.tool === "freehand"
                ? "bg-accent text-accent-foreground font-medium"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Freehand
          </button>
          <button
            type="button"
            onClick={() => updateDrawSession({ tool: "line" })}
            className={`px-2 py-1 text-xs cursor-pointer ${
              drawSession.tool === "line"
                ? "bg-accent text-accent-foreground font-medium"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Straight
          </button>
        </div>

        <label
          className="flex items-center gap-1.5 text-xs text-muted-foreground cursor-pointer"
          title="Stroke color"
        >
          <input
            type="color"
            value={drawSession.color}
            onChange={(e) => updateDrawSession({ color: e.target.value })}
            className="w-6 h-6 rounded border border-input bg-transparent cursor-pointer p-0"
          />
        </label>

        <div className="flex items-center gap-1.5">
          <input
            type="range"
            min={1}
            max={32}
            step={1}
            value={drawSession.strokeWidth}
            onChange={(e) =>
              updateDrawSession({
                strokeWidth: parseInt(e.target.value) || 1,
              })
            }
            className="w-20 accent-primary h-1.5 bg-muted rounded cursor-pointer"
          />
          <span className="text-xs font-mono text-muted-foreground w-8">
            {drawSession.strokeWidth}px
          </span>
        </div>

        <Select
          value={drawSession.dashStyle}
          onValueChange={(val: "solid" | "dashed" | "dotted") =>
            updateDrawSession({ dashStyle: val })
          }
        >
          <SelectTrigger className="h-7 w-24 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="solid">Solid</SelectItem>
            <SelectItem value="dashed">Dashed</SelectItem>
            <SelectItem value="dotted">Dotted</SelectItem>
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1 border-l border-border pl-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={draftStrokes.length === 0}
            onClick={() => setDraftStrokes((prev) => prev.slice(0, -1))}
          >
            Undo
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={draftStrokes.length === 0}
            onClick={() => setDraftStrokes([])}
          >
            Clear
          </Button>
        </div>

        <div className="flex items-center gap-1.5 border-l border-border pl-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={stopDrawMode}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-7 px-3 text-xs"
            onClick={handleCommit}
          >
            Done
          </Button>
        </div>
      </div>
    </div>
  );
}
