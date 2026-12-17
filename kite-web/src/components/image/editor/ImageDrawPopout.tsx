import React from "react";
import {
  EraserIcon,
  HandIcon,
  MinusIcon,
  Redo2Icon,
  Trash2Icon,
  Undo2Icon,
  WavesIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DRAW_BRUSH_PRESETS,
  DRAW_COLOR_PALETTE,
  DrawBrushType,
  getBrushPreset,
} from "@/lib/image/drawBrushes";
import { useImageEditorStore } from "@/lib/image/state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ColorInput } from "./ColorPicker";
import { useResolvedHex } from "./ColorPanel";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

function BrushNibIllustration({
  brush,
  color,
  active,
  className,
}: {
  brush: DrawBrushType | "eraser";
  color: string;
  active: boolean;
  className?: string;
}) {
  const tipColor = brush === "eraser" ? "#f472b6" : color;
  const barrel = "currentColor";
  const svgClass = cn(
    "w-8 h-3.5 flex-none overflow-visible transition-transform duration-150 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none",
    active && "translate-x-0.5",
    className
  );

  switch (brush) {
    case "pen":
      return (
        <svg viewBox="0 0 44 18" className={svgClass}>
          <path
            d="M2 5 H26 L34 7.5 V10.5 L26 13 H2 Z"
            fill={barrel}
            fillOpacity={0.22}
            stroke={barrel}
            strokeOpacity={0.55}
            strokeWidth={1.1}
          />
          <path d="M34 7.5 L42 9 L34 10.5 Z" fill={tipColor} />
          <circle cx={42} cy={9} r={active ? 1.8 : 1.3} fill={tipColor} />
        </svg>
      );
    case "pencil":
      return (
        <svg viewBox="0 0 44 18" className={svgClass}>
          <rect
            x={2}
            y={5}
            width={27}
            height={8}
            rx={1}
            fill={barrel}
            fillOpacity={0.18}
            stroke={barrel}
            strokeOpacity={0.55}
            strokeWidth={1.1}
          />
          <path d="M29 5 L38 9 L29 13 Z" fill="#e5c799" fillOpacity={0.85} />
          <path d="M37 7.8 L42 9 L37 10.2 Z" fill={tipColor} />
        </svg>
      );
    case "marker":
      return (
        <svg viewBox="0 0 44 18" className={svgClass}>
          <rect
            x={2}
            y={4}
            width={26}
            height={10}
            rx={2}
            fill={barrel}
            fillOpacity={0.22}
            stroke={barrel}
            strokeOpacity={0.55}
            strokeWidth={1.1}
          />
          <rect
            x={28}
            y={6}
            width={5}
            height={6}
            fill={barrel}
            fillOpacity={0.35}
          />
          <path d="M33 6 L42 4.5 L40 13.5 L33 12 Z" fill={tipColor} />
        </svg>
      );
    case "highlighter":
      return (
        <svg viewBox="0 0 44 18" className={svgClass}>
          <rect
            x={2}
            y={3.5}
            width={25}
            height={11}
            rx={2}
            fill={tipColor}
            fillOpacity={0.22}
            stroke={barrel}
            strokeOpacity={0.5}
            strokeWidth={1.1}
          />
          <path
            d="M27 5 L34 5 L42 3.5 L39 14 L27 13 Z"
            fill={tipColor}
            fillOpacity={0.65}
          />
        </svg>
      );
    case "brush":
      return (
        <svg viewBox="0 0 44 18" className={svgClass}>
          <path
            d="M2 6.5 L25 5.5 V12.5 L2 11.5 Z"
            fill={barrel}
            fillOpacity={0.22}
            stroke={barrel}
            strokeOpacity={0.55}
            strokeWidth={1.1}
          />
          <rect
            x={25}
            y={5}
            width={5}
            height={8}
            fill={barrel}
            fillOpacity={0.45}
          />
          <path
            d="M30 5 C35 4 40 7 43 9 C39 11 35 13.5 30 13 Z"
            fill={tipColor}
          />
        </svg>
      );
    case "crayon":
      return (
        <svg viewBox="0 0 44 18" className={svgClass}>
          <rect
            x={2}
            y={4.5}
            width={29}
            height={9}
            rx={1.5}
            fill={tipColor}
            fillOpacity={0.45}
            stroke={barrel}
            strokeOpacity={0.5}
            strokeWidth={1.1}
          />
          <line
            x1={8}
            y1={4.5}
            x2={8}
            y2={13.5}
            stroke={barrel}
            strokeOpacity={0.5}
            strokeWidth={1.2}
          />
          <line
            x1={25}
            y1={4.5}
            x2={25}
            y2={13.5}
            stroke={barrel}
            strokeOpacity={0.5}
            strokeWidth={1.2}
          />
          <path d="M31 5 L41 7.5 L41 10.5 L31 13 Z" fill={tipColor} />
        </svg>
      );
    case "spray":
      return (
        <svg viewBox="0 0 44 18" className={svgClass}>
          <rect
            x={2}
            y={4.5}
            width={22}
            height={9}
            rx={2}
            fill={barrel}
            fillOpacity={0.22}
            stroke={barrel}
            strokeOpacity={0.55}
            strokeWidth={1.1}
          />
          <rect
            x={24}
            y={6.5}
            width={5}
            height={5}
            rx={1}
            fill={barrel}
            fillOpacity={0.4}
          />
          <circle cx={34} cy={9} r={1.3} fill={tipColor} />
          <circle cx={38} cy={5.5} r={1.1} fill={tipColor} fillOpacity={0.8} />
          <circle cx={40} cy={9} r={1.5} fill={tipColor} />
          <circle cx={38} cy={12.5} r={1.1} fill={tipColor} fillOpacity={0.8} />
          <circle cx={42.5} cy={7} r={0.9} fill={tipColor} fillOpacity={0.65} />
          <circle
            cx={42.5}
            cy={11}
            r={0.9}
            fill={tipColor}
            fillOpacity={0.65}
          />
        </svg>
      );
    case "eraser":
      return (
        <svg viewBox="0 0 44 18" className={svgClass}>
          <rect
            x={4}
            y={4.5}
            width={24}
            height={9}
            rx={1.5}
            fill={barrel}
            fillOpacity={0.2}
            stroke={barrel}
            strokeOpacity={0.5}
            strokeWidth={1.1}
          />
          <rect
            x={28}
            y={4.5}
            width={12}
            height={9}
            rx={2}
            fill="#f472b6"
            fillOpacity={0.85}
          />
        </svg>
      );
  }
}

const SIZE_PRESETS = [2, 5, 10, 18, 28];

interface ImageDrawPopoutProps {
  variant?: "sidebar" | "drawer" | "floating";
  className?: string;
  strokeCount?: number;
  canUndo?: boolean;
  canRedo?: boolean;
  isPanning?: boolean;
  onTogglePan?: () => void;
  onResumeDraw?: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  onClear?: () => void;
  onCancel?: () => void;
  onDone?: () => void;
}

export default function ImageDrawPopout({
  variant = "floating",
  className,
  strokeCount: strokeCountProp,
  canUndo: canUndoProp,
  canRedo: canRedoProp,
  isPanning: isPanningProp,
  onTogglePan: onTogglePanProp,
  onResumeDraw: onResumeDrawProp,
  onUndo: onUndoProp,
  onRedo: onRedoProp,
  onClear: onClearProp,
  onCancel: onCancelProp,
  onDone: onDoneProp,
}: ImageDrawPopoutProps) {
  const tool = useImageEditorStore((s) => s.drawSession.tool);
  const brushType = useImageEditorStore((s) => s.drawSession.brushType);
  const color = useImageEditorStore((s) => s.drawSession.color);
  const strokeWidth = useImageEditorStore((s) => s.drawSession.strokeWidth);
  const opacity = useImageEditorStore((s) => s.drawSession.opacity);
  const straightLine = useImageEditorStore((s) => s.drawSession.straightLine);
  const dashStyle = useImageEditorStore((s) => s.drawSession.dashStyle);
  const storeIsPanning = useImageEditorStore((s) => s.drawSession.isPanning);
  const storeStrokeCount = useImageEditorStore(
    (s) => s.drawSession.draftStrokes.length
  );
  const storeCanUndo = useImageEditorStore(
    (s) => s.drawSession.undoStack.length > 0
  );
  const storeCanRedo = useImageEditorStore(
    (s) => s.drawSession.redoStack.length > 0
  );

  const updateDrawSession = useImageEditorStore((s) => s.updateDrawSession);
  const undoDrawStroke = useImageEditorStore((s) => s.undoDrawStroke);
  const redoDrawStroke = useImageEditorStore((s) => s.redoDrawStroke);
  const clearDrawStrokes = useImageEditorStore((s) => s.clearDrawStrokes);
  const setDrawPanning = useImageEditorStore((s) => s.setDrawPanning);
  const toggleDrawPanning = useImageEditorStore((s) => s.toggleDrawPanning);
  const commitDrawSession = useImageEditorStore((s) => s.commitDrawSession);
  const stopDrawMode = useImageEditorStore((s) => s.stopDrawMode);

  const strokeCount = strokeCountProp ?? storeStrokeCount;
  const canUndo = canUndoProp ?? storeCanUndo;
  const canRedo = canRedoProp ?? storeCanRedo;
  const isPanning = isPanningProp ?? storeIsPanning;
  const onTogglePan = onTogglePanProp ?? toggleDrawPanning;
  const onResumeDraw = onResumeDrawProp ?? (() => setDrawPanning(false));
  const onUndo = onUndoProp ?? undoDrawStroke;
  const onRedo = onRedoProp ?? redoDrawStroke;
  const onClear = onClearProp ?? clearDrawStrokes;
  const onCancel = onCancelProp ?? stopDrawMode;
  const onDone = onDoneProp ?? commitDrawSession;

  const isSidebar = variant === "sidebar";
  const isDrawer = variant === "drawer";
  const activePreset = getBrushPreset(brushType);
  const opacityPct = Math.round((opacity ?? 1) * 100);
  const resolvedDrawColor = useResolvedHex(color, "#ffffff");

  const handleSelectBrush = (brushId: DrawBrushType) => {
    const preset = getBrushPreset(brushId);
    onResumeDraw();
    updateDrawSession({
      tool: "draw",
      brushType: brushId,
      strokeWidth: preset.defaultSize,
      opacity: preset.defaultOpacity,
      dashStyle: "solid",
      smooth: preset.smooth,
    });
  };

  return (
    <div
      data-draw-popout="true"
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      className={cn(
        !isDrawer &&
          "animate-in fade-in-0 slide-in-from-left-2 duration-150 motion-reduce:animate-none",
        isSidebar || isDrawer
          ? "w-full h-full flex flex-col min-h-0 overflow-hidden"
          : "pointer-events-auto absolute left-3 top-3 bottom-3 z-50 w-[264px] max-h-[calc(100%-24px)] flex flex-col rounded-xl border border-border bg-popover/95 backdrop-blur-md text-popover-foreground shadow-xl overflow-hidden",
        className
      )}
    >
      {/* Header matching LayersTab / AddLayerTab (hidden inside mobile drawer where DrawerHeaderRow sits) */}
      {!isDrawer && (
        <div
          className={cn(
            "flex-none border-b border-border/50",
            isSidebar ? "p-5 pb-4" : "px-3.5 py-2.5"
          )}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <div
                className={cn(
                  "text-foreground truncate",
                  isSidebar ? "text-xl font-bold" : "text-sm font-semibold"
                )}
              >
                Draw
              </div>
              <Badge
                variant="secondary"
                className="text-xs px-2 py-0.5 font-normal tabular-nums"
              >
                {strokeCount}
              </Badge>
            </div>

            <div className="flex items-center gap-1 flex-none">
              <Button
                type="button"
                variant={isPanning ? "secondary" : "ghost"}
                size="icon"
                aria-pressed={isPanning}
                className="h-8 w-8 transition-[colors,transform] duration-150 active:scale-95 motion-reduce:transition-none"
                onClick={onTogglePan}
                title="Pan canvas (H or hold Space)"
              >
                <HandIcon className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 transition-[colors,transform] duration-150 active:scale-95 motion-reduce:transition-none"
                disabled={!canUndo}
                onClick={onUndo}
                title="Undo stroke (Ctrl+Z)"
              >
                <Undo2Icon className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 transition-[colors,transform] duration-150 active:scale-95 motion-reduce:transition-none"
                disabled={!canRedo}
                onClick={onRedo}
                title="Redo stroke (Ctrl+Y)"
              >
                <Redo2Icon className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 text-destructive hover:text-destructive transition-[colors,transform] duration-150 active:scale-95 motion-reduce:transition-none"
                disabled={strokeCount === 0}
                onClick={onClear}
                title="Clear all strokes"
              >
                <Trash2Icon className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div
            className={cn(
              "text-muted-foreground truncate mt-1",
              isSidebar ? "text-sm" : "text-xs"
            )}
          >
            {isPanning
              ? "Drag canvas to pan"
              : tool === "eraser"
              ? "Drag over strokes to erase"
              : activePreset.description}
          </div>
        </div>
      )}

      {/* Scrollable Instrument Grid & Properties matching Kite tabs */}
      <ScrollArea className="flex-1 min-h-0">
        <div
          className={cn(
            "space-y-4",
            isSidebar ? "p-5 pt-4" : isDrawer ? "p-4 pb-6" : "p-3.5"
          )}
        >
          {/* Instruments 2-Column Grid */}
          <div className="space-y-2">
            <Label className="text-xs text-muted-foreground">Tool</Label>
            <div className="grid grid-cols-2 gap-1.5">
              {DRAW_BRUSH_PRESETS.map((preset) => {
                const isSelected =
                  !isPanning && tool === "draw" && brushType === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleSelectBrush(preset.id)}
                    title={preset.description}
                    className={cn(
                      "group h-10 px-2.5 rounded-md border flex items-center gap-2 text-left cursor-pointer",
                      "transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      isSelected
                        ? "bg-accent text-foreground border-foreground/20 shadow-sm"
                        : "border-transparent bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    <BrushNibIllustration
                      brush={preset.id}
                      color={resolvedDrawColor}
                      active={isSelected}
                      className={
                        isSidebar || isDrawer ? "w-8 h-3.5" : "w-6 h-3"
                      }
                    />
                    <span className="text-xs font-medium flex-1 truncate">
                      {preset.label}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                aria-pressed={!isPanning && tool === "eraser"}
                onClick={() => {
                  onResumeDraw();
                  updateDrawSession({ tool: "eraser" });
                }}
                title="Erase individual strokes"
                className={cn(
                  "group h-10 px-2.5 rounded-md border flex items-center gap-2 text-left cursor-pointer",
                  "transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] motion-reduce:transition-none",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  !isPanning && tool === "eraser"
                    ? "bg-accent text-foreground border-foreground/20 shadow-sm"
                    : "border-transparent bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <BrushNibIllustration
                  brush="eraser"
                  color={resolvedDrawColor}
                  active={!isPanning && tool === "eraser"}
                  className={isSidebar || isDrawer ? "w-8 h-3.5" : "w-6 h-3"}
                />
                <span className="text-xs font-medium flex-1 flex items-center gap-1 truncate">
                  <span className="truncate">Eraser</span>
                  <EraserIcon className="h-3 w-3 opacity-70 flex-none" />
                </span>
              </button>
            </div>
          </div>

          {/* Color & Swatches */}
          {tool !== "eraser" && (
            <div className="space-y-2.5 pt-3 border-t border-border/50 animate-in fade-in-0 duration-150 motion-reduce:animate-none">
              <Label className="text-xs text-muted-foreground block">
                Color
              </Label>
              <ColorInput
                value={color}
                onChange={(nextColor) =>
                  updateDrawSession({ color: nextColor })
                }
                placeholder="#ffffff"
                label="Draw Color"
                mode="popover"
                popoverSide={isDrawer ? "top" : "right"}
              />
              <div className="grid grid-cols-6 gap-2 pt-0.5 justify-items-center">
                {DRAW_COLOR_PALETTE.map((hex) => {
                  const active = color.toLowerCase() === hex.toLowerCase();
                  return (
                    <button
                      key={hex}
                      type="button"
                      aria-pressed={active}
                      onClick={() => updateDrawSession({ color: hex })}
                      className={cn(
                        "h-7 w-7 rounded-full border cursor-pointer",
                        "transition-transform duration-150 ease-out hover:scale-105 active:scale-95 motion-reduce:transition-none",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "ring-2 ring-primary ring-offset-2 ring-offset-background scale-105 border-primary"
                          : "border-border/70"
                      )}
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Stroke Width / Eraser Size */}
          <div className="space-y-2.5 pt-3 border-t border-border/50">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">
                {tool === "eraser" ? "Eraser Size" : "Stroke Weight"}
              </Label>
              <span className="text-xs text-muted-foreground font-mono">
                {strokeWidth}px
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              {SIZE_PRESETS.map((sz, idx) => {
                const dotSize = 5 + idx * 3;
                const active = strokeWidth === sz;
                return (
                  <Button
                    key={sz}
                    type="button"
                    variant={active ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => updateDrawSession({ strokeWidth: sz })}
                    title={`${sz}px`}
                    className="h-8 flex-1 px-0 transition-[colors,transform] duration-150 active:scale-95 motion-reduce:transition-none"
                  >
                    <span
                      className="rounded-full bg-current"
                      style={{ width: dotSize, height: dotSize }}
                    />
                  </Button>
                );
              })}
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={40}
                step={1}
                value={strokeWidth}
                onChange={(e) =>
                  updateDrawSession({
                    strokeWidth: parseInt(e.target.value, 10) || 1,
                  })
                }
                className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
              />
              <NumberInput
                min={1}
                max={40}
                value={strokeWidth}
                onChange={(val) => updateDrawSession({ strokeWidth: val })}
                className="w-16 h-8 text-xs font-mono text-center"
              />
            </div>
          </div>

          {/* Opacity, Mode & Stroke Style */}
          {tool !== "eraser" && (
            <div className="space-y-3 pt-3 border-t border-border/50 animate-in fade-in-0 duration-150 motion-reduce:animate-none">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground">
                    Opacity
                  </Label>
                  <span className="text-xs text-muted-foreground font-mono">
                    {opacityPct}%
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={opacityPct}
                    onChange={(e) =>
                      updateDrawSession({
                        opacity: Math.max(
                          0.1,
                          Math.min(1, parseInt(e.target.value, 10) / 100)
                        ),
                      })
                    }
                    className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
                  />
                  <NumberInput
                    min={10}
                    max={100}
                    value={opacityPct}
                    onChange={(val) =>
                      updateDrawSession({
                        opacity: Math.max(0.1, Math.min(1, val / 100)),
                      })
                    }
                    className="w-16 h-8 text-xs font-mono text-center"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">Mode</Label>
                <div className="grid grid-cols-2 gap-1.5">
                  <Button
                    type="button"
                    variant={!straightLine ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => updateDrawSession({ straightLine: false })}
                    className="h-8 text-xs gap-1.5 transition-[colors,transform] duration-150 active:scale-[0.98] motion-reduce:transition-none"
                  >
                    <WavesIcon className="h-3.5 w-3.5" />
                    <span>Freehand</span>
                  </Button>
                  <Button
                    type="button"
                    variant={straightLine ? "secondary" : "outline"}
                    size="sm"
                    onClick={() => updateDrawSession({ straightLine: true })}
                    className="h-8 text-xs gap-1.5 transition-[colors,transform] duration-150 active:scale-[0.98] motion-reduce:transition-none"
                  >
                    <MinusIcon className="h-3.5 w-3.5" />
                    <span>Straight</span>
                  </Button>
                </div>
              </div>

              {activePreset.supportsDash && (
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">
                    Stroke Style
                  </Label>
                  <Select
                    value={dashStyle}
                    onValueChange={(val: "solid" | "dashed" | "dotted") =>
                      updateDrawSession({ dashStyle: val })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="solid">Solid Stroke</SelectItem>
                      <SelectItem value="dashed">Dashed Stroke</SelectItem>
                      <SelectItem value="dotted">Dotted Stroke</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}

          {isDrawer && (
            <div className="space-y-2.5 pt-3 border-t border-border/50">
              <div className="text-xs text-muted-foreground text-center">
                Pinch or drag with 2 fingers to pan &amp; zoom
              </div>
              {strokeCount > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 w-full text-destructive hover:text-destructive gap-2"
                  onClick={onClear}
                >
                  <Trash2Icon className="h-4 w-4" />
                  Clear all strokes ({strokeCount})
                </Button>
              )}
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Footer Actions matching Kite's h-9 primary/outline buttons */}
      {!isDrawer && (
        <div
          className={cn(
            "border-t border-border/50 bg-muted/20 space-y-2 flex-none",
            isSidebar ? "px-5 py-3.5" : "px-3.5 pt-2.5 pb-3"
          )}
        >
          <div className="text-xs text-muted-foreground text-center">
            Scroll to zoom · Hold Space to pan
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="h-9 flex-1 transition-[colors,transform] duration-150 active:scale-[0.98] motion-reduce:transition-none"
              onClick={onCancel}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-9 flex-1 transition-[colors,transform] duration-150 active:scale-[0.98] motion-reduce:transition-none"
              onClick={onDone}
            >
              Done{strokeCount > 0 ? ` (${strokeCount})` : ""}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
