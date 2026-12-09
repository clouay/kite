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
import { Button } from "@/components/ui/button";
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
}: {
  brush: DrawBrushType | "eraser";
  color: string;
  active: boolean;
}) {
  const tipColor = brush === "eraser" ? "#f472b6" : color;
  const barrel = "currentColor";

  switch (brush) {
    case "pen":
      return (
        <svg viewBox="0 0 44 18" className="w-9 h-4 flex-none overflow-visible">
          <path d="M2 5 H26 L34 7.5 V10.5 L26 13 H2 Z" fill={barrel} fillOpacity={0.22} stroke={barrel} strokeOpacity={0.55} strokeWidth={1.1} />
          <path d="M34 7.5 L42 9 L34 10.5 Z" fill={tipColor} />
          <circle cx={42} cy={9} r={active ? 1.8 : 1.3} fill={tipColor} />
        </svg>
      );
    case "pencil":
      return (
        <svg viewBox="0 0 44 18" className="w-9 h-4 flex-none overflow-visible">
          <rect x={2} y={5} width={27} height={8} rx={1} fill={barrel} fillOpacity={0.18} stroke={barrel} strokeOpacity={0.55} strokeWidth={1.1} />
          <path d="M29 5 L38 9 L29 13 Z" fill="#e5c799" fillOpacity={0.85} />
          <path d="M37 7.8 L42 9 L37 10.2 Z" fill={tipColor} />
        </svg>
      );
    case "marker":
      return (
        <svg viewBox="0 0 44 18" className="w-9 h-4 flex-none overflow-visible">
          <rect x={2} y={4} width={26} height={10} rx={2} fill={barrel} fillOpacity={0.22} stroke={barrel} strokeOpacity={0.55} strokeWidth={1.1} />
          <rect x={28} y={6} width={5} height={6} fill={barrel} fillOpacity={0.35} />
          <path d="M33 6 L42 4.5 L40 13.5 L33 12 Z" fill={tipColor} />
        </svg>
      );
    case "highlighter":
      return (
        <svg viewBox="0 0 44 18" className="w-9 h-4 flex-none overflow-visible">
          <rect x={2} y={3.5} width={25} height={11} rx={2} fill={tipColor} fillOpacity={0.22} stroke={barrel} strokeOpacity={0.5} strokeWidth={1.1} />
          <path d="M27 5 L34 5 L42 3.5 L39 14 L27 13 Z" fill={tipColor} fillOpacity={0.65} />
        </svg>
      );
    case "brush":
      return (
        <svg viewBox="0 0 44 18" className="w-9 h-4 flex-none overflow-visible">
          <path d="M2 6.5 L25 5.5 V12.5 L2 11.5 Z" fill={barrel} fillOpacity={0.22} stroke={barrel} strokeOpacity={0.55} strokeWidth={1.1} />
          <rect x={25} y={5} width={5} height={8} fill={barrel} fillOpacity={0.45} />
          <path d="M30 5 C35 4 40 7 43 9 C39 11 35 13.5 30 13 Z" fill={tipColor} />
        </svg>
      );
    case "crayon":
      return (
        <svg viewBox="0 0 44 18" className="w-9 h-4 flex-none overflow-visible">
          <rect x={2} y={4.5} width={29} height={9} rx={1.5} fill={tipColor} fillOpacity={0.45} stroke={barrel} strokeOpacity={0.5} strokeWidth={1.1} />
          <line x1={8} y1={4.5} x2={8} y2={13.5} stroke={barrel} strokeOpacity={0.5} strokeWidth={1.2} />
          <line x1={25} y1={4.5} x2={25} y2={13.5} stroke={barrel} strokeOpacity={0.5} strokeWidth={1.2} />
          <path d="M31 5 L41 7.5 L41 10.5 L31 13 Z" fill={tipColor} />
        </svg>
      );
    case "spray":
      return (
        <svg viewBox="0 0 44 18" className="w-9 h-4 flex-none overflow-visible">
          <rect x={2} y={4.5} width={22} height={9} rx={2} fill={barrel} fillOpacity={0.22} stroke={barrel} strokeOpacity={0.55} strokeWidth={1.1} />
          <rect x={24} y={6.5} width={5} height={5} rx={1} fill={barrel} fillOpacity={0.4} />
          <circle cx={34} cy={9} r={1.3} fill={tipColor} />
          <circle cx={38} cy={5.5} r={1.1} fill={tipColor} fillOpacity={0.8} />
          <circle cx={40} cy={9} r={1.5} fill={tipColor} />
          <circle cx={38} cy={12.5} r={1.1} fill={tipColor} fillOpacity={0.8} />
          <circle cx={42.5} cy={7} r={0.9} fill={tipColor} fillOpacity={0.65} />
          <circle cx={42.5} cy={11} r={0.9} fill={tipColor} fillOpacity={0.65} />
        </svg>
      );
    case "eraser":
      return (
        <svg viewBox="0 0 44 18" className="w-9 h-4 flex-none overflow-visible">
          <rect x={4} y={4.5} width={24} height={9} rx={1.5} fill={barrel} fillOpacity={0.2} stroke={barrel} strokeOpacity={0.5} strokeWidth={1.1} />
          <rect x={28} y={4.5} width={12} height={9} rx={2} fill="#f472b6" fillOpacity={0.85} />
        </svg>
      );
  }
}

const SIZE_PRESETS = [2, 5, 10, 18, 28];

interface ImageDrawPopoutProps {
  strokeCount: number;
  canUndo: boolean;
  canRedo: boolean;
  isPanning?: boolean;
  onTogglePan?: () => void;
  onResumeDraw?: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onCancel: () => void;
  onDone: () => void;
}

export default function ImageDrawPopout({
  strokeCount,
  canUndo,
  canRedo,
  isPanning = false,
  onTogglePan,
  onResumeDraw,
  onUndo,
  onRedo,
  onClear,
  onCancel,
  onDone,
}: ImageDrawPopoutProps) {
  const drawSession = useImageEditorStore((s) => s.drawSession);
  const updateDrawSession = useImageEditorStore((s) => s.updateDrawSession);

  const activePreset = getBrushPreset(drawSession.brushType);
  const opacityPct = Math.round((drawSession.opacity ?? 1) * 100);
  const resolvedDrawColor = useResolvedHex(drawSession.color, "#ffffff");

  const handleSelectBrush = (brushId: DrawBrushType) => {
    const preset = getBrushPreset(brushId);
    onResumeDraw?.();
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
      className="pointer-events-auto absolute left-3 top-3 bottom-3 z-50 w-[256px] max-h-[calc(100%-24px)] flex flex-col rounded-xl border border-border bg-popover/95 backdrop-blur-md text-popover-foreground shadow-xl overflow-hidden"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-border/60 flex items-center justify-between flex-none">
        <div>
          <div className="text-sm font-semibold leading-tight">Draw</div>
          <div className="text-[11px] text-muted-foreground">
            {isPanning
              ? "Drag canvas to pan"
              : drawSession.tool === "eraser"
              ? "Drag over strokes to erase"
              : activePreset.label}
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          {onTogglePan && (
            <Button
              type="button"
              variant={isPanning ? "secondary" : "ghost"}
              size="icon"
              className="h-7 w-7"
              onClick={onTogglePan}
              title="Pan canvas (H or hold Space)"
            >
              <HandIcon className="h-3.5 w-3.5" />
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            disabled={!canUndo}
            onClick={onUndo}
            title="Undo stroke (Ctrl+Z)"
          >
            <Undo2Icon className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7"
            disabled={!canRedo}
            onClick={onRedo}
            title="Redo stroke (Ctrl+Y)"
          >
            <Redo2Icon className="h-3.5 w-3.5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-7 w-7 text-destructive hover:text-destructive"
            disabled={strokeCount === 0}
            onClick={onClear}
            title="Clear all strokes"
          >
            <Trash2Icon className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Scrollable Instrument Dock & Properties */}
      <div className="flex-1 min-h-0 overflow-y-auto px-3 py-3 space-y-4">
        {/* Instruments Dock */}
        <div className="space-y-1">
          {DRAW_BRUSH_PRESETS.map((preset) => {
            const isSelected =
              !isPanning &&
              drawSession.tool === "draw" &&
              drawSession.brushType === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectBrush(preset.id)}
                title={preset.description}
                className={cn(
                  "w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer",
                  isSelected
                    ? "bg-muted text-foreground ring-1 ring-border shadow-sm"
                    : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
                )}
              >
                <BrushNibIllustration
                  brush={preset.id}
                  color={resolvedDrawColor}
                  active={isSelected}
                />
                <span className="text-xs font-medium flex-1 truncate">
                  {preset.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => {
              onResumeDraw?.();
              updateDrawSession({ tool: "eraser" });
            }}
            title="Erase individual strokes"
            className={cn(
              "w-full flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg text-left transition-colors cursor-pointer",
              !isPanning && drawSession.tool === "eraser"
                ? "bg-muted text-foreground ring-1 ring-border shadow-sm"
                : "text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            )}
          >
            <BrushNibIllustration
              brush="eraser"
              color={resolvedDrawColor}
              active={!isPanning && drawSession.tool === "eraser"}
            />
            <span className="text-xs font-medium flex-1 flex items-center gap-1.5">
              <span>Eraser</span>
              <EraserIcon className="h-3 w-3 opacity-70" />
            </span>
          </button>
        </div>

        {/* Color Swatches */}
        {drawSession.tool !== "eraser" && (
          <div className="space-y-2 pt-3 border-t border-border/50">
            <span className="text-[11px] font-medium text-muted-foreground block">
              Color
            </span>
            <ColorInput
              value={drawSession.color}
              onChange={(color) => updateDrawSession({ color })}
              placeholder="#ffffff"
              label="Draw Color"
              mode="popover"
              popoverSide="right"
            />
            <div className="grid grid-cols-6 gap-1.5 pt-0.5">
              {DRAW_COLOR_PALETTE.map((hex) => {
                const active =
                  drawSession.color.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => updateDrawSession({ color: hex })}
                    className={cn(
                      "w-7 h-7 rounded-full border transition-transform cursor-pointer",
                      active
                        ? "ring-2 ring-primary ring-offset-2 ring-offset-popover scale-105 border-primary"
                        : "border-border/70 hover:scale-105"
                    )}
                    style={{ backgroundColor: hex }}
                    title={hex}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Stroke Weight */}
        <div className="space-y-2 pt-3 border-t border-border/50">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground">
              {drawSession.tool === "eraser" ? "Eraser Size" : "Stroke Weight"}
            </span>
            <span className="text-[11px] font-mono text-muted-foreground">
              {drawSession.strokeWidth}px
            </span>
          </div>
          <div className="flex items-center justify-between gap-1.5">
            {SIZE_PRESETS.map((sz, idx) => {
              const dotSize = 5 + idx * 3;
              const active = drawSession.strokeWidth === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => updateDrawSession({ strokeWidth: sz })}
                  title={`${sz}px`}
                  className={cn(
                    "flex-1 h-7 rounded-md flex items-center justify-center border transition-colors cursor-pointer",
                    active
                      ? "bg-primary/15 border-primary text-primary"
                      : "border-border/60 hover:bg-muted text-foreground/75"
                  )}
                >
                  <span
                    className="rounded-full bg-current"
                    style={{ width: dotSize, height: dotSize }}
                  />
                </button>
              );
            })}
          </div>
          <input
            type="range"
            min={1}
            max={40}
            step={1}
            value={drawSession.strokeWidth}
            onChange={(e) =>
              updateDrawSession({
                strokeWidth: parseInt(e.target.value, 10) || 1,
              })
            }
            className="w-full accent-primary h-1.5 bg-muted rounded cursor-pointer"
          />
        </div>

        {/* Opacity & Line Mode */}
        {drawSession.tool !== "eraser" && (
          <>
            <div className="space-y-1.5 pt-3 border-t border-border/50">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-muted-foreground">
                  Transparency
                </span>
                <span className="text-[11px] font-mono text-muted-foreground">
                  {opacityPct}%
                </span>
              </div>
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
                className="w-full accent-primary h-1.5 bg-muted rounded cursor-pointer"
              />
            </div>

            <div className="space-y-2 pt-3 border-t border-border/50">
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => updateDrawSession({ straightLine: false })}
                  className={cn(
                    "h-7 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 border cursor-pointer transition-colors",
                    !drawSession.straightLine
                      ? "bg-primary/15 border-primary text-foreground"
                      : "border-border/60 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <WavesIcon className="h-3.5 w-3.5" />
                  <span>Freehand</span>
                </button>
                <button
                  type="button"
                  onClick={() => updateDrawSession({ straightLine: true })}
                  className={cn(
                    "h-7 rounded-md text-xs font-medium flex items-center justify-center gap-1.5 border cursor-pointer transition-colors",
                    drawSession.straightLine
                      ? "bg-primary/15 border-primary text-foreground"
                      : "border-border/60 text-muted-foreground hover:text-foreground"
                  )}
                >
                  <MinusIcon className="h-3.5 w-3.5" />
                  <span>Straight</span>
                </button>
              </div>

              {activePreset.supportsDash && (
                <Select
                  value={drawSession.dashStyle}
                  onValueChange={(val: "solid" | "dashed" | "dotted") =>
                    updateDrawSession({ dashStyle: val })
                  }
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="solid">Solid Stroke</SelectItem>
                    <SelectItem value="dashed">Dashed Stroke</SelectItem>
                    <SelectItem value="dotted">Dotted Stroke</SelectItem>
                  </SelectContent>
                </Select>
              )}
            </div>
          </>
        )}
      </div>

      {/* Footer Actions */}
      <div className="px-3.5 pt-2 pb-2.5 border-t border-border/60 bg-muted/20 space-y-2 flex-none">
        <div className="text-[10px] text-muted-foreground text-center">
          Scroll to zoom · Hold Space to pan
        </div>
        <div className="flex items-center justify-between gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-8 flex-1 text-xs"
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-8 flex-1 text-xs"
            onClick={onDone}
          >
            Done{strokeCount > 0 ? ` (${strokeCount})` : ""}
          </Button>
        </div>
      </div>
    </div>
  );
}
