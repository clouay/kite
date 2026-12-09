import { Button } from "@/components/ui/button";
import { useImageEditorStore } from "@/lib/image/state";
import { cn } from "@/lib/utils";
import {
  EraserIcon,
  HandIcon,
  Maximize2Icon,
  PenToolIcon,
  Redo2Icon,
  SlidersHorizontalIcon,
  Undo2Icon,
} from "lucide-react";
import { useResolvedHex } from "./ColorPanel";

interface ImageMobileDrawBarProps {
  hidden?: boolean;
  onOpenTools: () => void;
  onFitView: () => void;
}

export default function ImageMobileDrawBar({
  hidden,
  onOpenTools,
  onFitView,
}: ImageMobileDrawBarProps) {
  const drawActive = useImageEditorStore((s) => s.drawSession.active);
  const tool = useImageEditorStore((s) => s.drawSession.tool);
  const color = useImageEditorStore((s) => s.drawSession.color);
  const strokeWidth = useImageEditorStore((s) => s.drawSession.strokeWidth);
  const isPanning = useImageEditorStore((s) => s.drawSession.isPanning);
  const strokeCount = useImageEditorStore(
    (s) => s.drawSession.draftStrokes.length
  );
  const canUndo = useImageEditorStore(
    (s) => s.drawSession.undoStack.length > 0
  );
  const canRedo = useImageEditorStore(
    (s) => s.drawSession.redoStack.length > 0
  );

  const updateDrawSession = useImageEditorStore((s) => s.updateDrawSession);
  const undoDrawStroke = useImageEditorStore((s) => s.undoDrawStroke);
  const redoDrawStroke = useImageEditorStore((s) => s.redoDrawStroke);
  const setDrawPanning = useImageEditorStore((s) => s.setDrawPanning);
  const toggleDrawPanning = useImageEditorStore((s) => s.toggleDrawPanning);
  const commitDrawSession = useImageEditorStore((s) => s.commitDrawSession);
  const stopDrawMode = useImageEditorStore((s) => s.stopDrawMode);

  const resolvedDrawColor = useResolvedHex(color, "#ffffff");

  if (!drawActive || hidden) return null;

  const isDrawActive = !isPanning && tool === "draw";
  const isEraserActive = !isPanning && tool === "eraser";
  const dotSize = Math.max(4, Math.min(12, Math.round(strokeWidth / 3 + 3)));

  return (
    <>
      {/* Top Floating Bar */}
      <div className="absolute top-2.5 inset-x-2.5 z-30 md:hidden pointer-events-none flex items-center justify-between gap-2 select-none">
        <div className="pointer-events-auto">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={stopDrawMode}
            className="h-9 px-3 rounded-full bg-background/95 backdrop-blur-md border border-border shadow-md text-xs font-medium"
          >
            Cancel
          </Button>
        </div>

        <div className="pointer-events-auto flex items-center gap-0.5 bg-background/95 backdrop-blur-md border border-border rounded-full p-0.5 shadow-md">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={undoDrawStroke}
            disabled={!canUndo}
            aria-label="Undo stroke"
            title="Undo stroke"
            className="size-8 rounded-full disabled:opacity-30"
          >
            <Undo2Icon className="size-4" aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={redoDrawStroke}
            disabled={!canRedo}
            aria-label="Redo stroke"
            title="Redo stroke"
            className="size-8 rounded-full disabled:opacity-30"
          >
            <Redo2Icon className="size-4" aria-hidden="true" />
          </Button>
          {isPanning && (
            <span className="text-[11px] font-medium text-primary px-2">
              Pan
            </span>
          )}
        </div>

        <div className="pointer-events-auto">
          <Button
            type="button"
            size="sm"
            onClick={commitDrawSession}
            className="h-9 px-3.5 rounded-full shadow-md text-xs font-medium"
          >
            Done{strokeCount > 0 ? ` (${strokeCount})` : ""}
          </Button>
        </div>
      </div>

      {/* Bottom Compact Draw Bar */}
      <div
        className={cn(
          "fixed bottom-0 inset-x-0 z-30 md:hidden bg-background/95 backdrop-blur-md border-t border-border",
          "px-2.5 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))]",
          "flex items-center justify-between gap-1.5 shadow-lg select-none"
        )}
      >
        <div className="bg-muted/60 p-0.5 rounded-full border border-border/50 flex items-center gap-0.5 flex-none">
          <Button
            type="button"
            variant={isDrawActive ? "secondary" : "ghost"}
            size="icon"
            aria-pressed={isDrawActive}
            aria-label="Draw tool"
            title="Draw tool"
            onClick={() => {
              setDrawPanning(false);
              updateDrawSession({ tool: "draw" });
            }}
            className="size-9 rounded-full"
          >
            <PenToolIcon className="size-4" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant={isEraserActive ? "secondary" : "ghost"}
            size="icon"
            aria-pressed={isEraserActive}
            aria-label="Eraser"
            title="Eraser"
            onClick={() => {
              setDrawPanning(false);
              updateDrawSession({ tool: "eraser" });
            }}
            className="size-9 rounded-full"
          >
            <EraserIcon className="size-4" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant={isPanning ? "secondary" : "ghost"}
            size="icon"
            aria-pressed={isPanning}
            aria-label="Pan canvas"
            title="Pan canvas"
            onClick={toggleDrawPanning}
            className="size-9 rounded-full"
          >
            <HandIcon className="size-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="flex items-center gap-1 flex-none">
          <button
            type="button"
            onClick={onOpenTools}
            aria-label="Brush color"
            title="Brush color"
            className="size-9 rounded-full border border-border bg-muted/60 flex items-center justify-center transition-transform active:scale-95 motion-reduce:transition-none"
          >
            <span
              className="size-5 rounded-full border border-border/80"
              style={{ backgroundColor: resolvedDrawColor }}
            />
          </button>

          <button
            type="button"
            onClick={onOpenTools}
            aria-label="Stroke weight"
            title="Stroke weight"
            className="h-9 px-2.5 rounded-full border border-border bg-muted/60 flex items-center gap-1.5 text-xs font-mono text-foreground transition-transform active:scale-95 motion-reduce:transition-none"
          >
            <span
              className="rounded-full bg-current flex-none"
              style={{ width: dotSize, height: dotSize }}
            />
            <span>{strokeWidth}px</span>
          </button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onOpenTools}
            aria-label="Draw tool settings"
            title="Draw tool settings"
            className="size-9 rounded-full"
          >
            <SlidersHorizontalIcon className="size-4" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onFitView}
            aria-label="Fit to view"
            title="Fit to view"
            className="size-9 rounded-full"
          >
            <Maximize2Icon className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </>
  );
}
