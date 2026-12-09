import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useImageEditorStore } from "@/lib/image/state";
import { Layer } from "@/lib/types/image.gen";
import {
  LayersIcon,
  LayoutTemplateIcon,
  Maximize2Icon,
  MoreHorizontalIcon,
  PencilIcon,
  PenToolIcon,
  PlusIcon,
  Redo2Icon,
  SlidersHorizontalIcon,
  Undo2Icon,
  XIcon,
} from "lucide-react";

interface Props {
  selectedLayerId: string | null;
  hidden?: boolean;
  onAddLayer: () => void;
  onEditSelection: () => void;
  onDeselect: () => void;
  onOpenLayers: () => void;
  onOpenCanvasSettings: () => void;
  onOpenTemplates: () => void;
  onStartDraw?: () => void;
  onFitView: () => void;
  onUndo?: () => void;
  onRedo?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  layerCount?: number;
}

export default function ImageMobileBottomBar({
  selectedLayerId,
  hidden,
  onAddLayer,
  onEditSelection,
  onDeselect,
  onOpenLayers,
  onOpenCanvasSettings,
  onOpenTemplates,
  onStartDraw,
  onFitView,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  layerCount = 0,
}: Props) {
  const selectedLayerName = useImageEditorStore((s) => {
    if (!selectedLayerId || selectedLayerId === "canvas") return null;
    return (
      s.template.data?.layers?.find((l: Layer) => l.id === selectedLayerId)
        ?.name ?? null
    );
  });

  const selectionTitle =
    selectedLayerId === "canvas" ? "Canvas" : selectedLayerName || "Layer";

  return (
    <div
      className={cn(
        "fixed bottom-0 inset-x-0 z-30 md:hidden bg-background/95 backdrop-blur-md border-t border-border px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-2 shadow-lg select-none",
        hidden && "hidden"
      )}
    >
      <div className="flex items-center gap-1.5 min-w-0">
        <Button
          size="sm"
          className="gap-1.5 h-9 rounded-full px-3 flex-none font-medium shadow-sm"
          onClick={onAddLayer}
        >
          <PlusIcon className="size-4" />
          <span className={selectedLayerId ? "hidden sm:inline" : ""}>
            Add Layer
          </span>
        </Button>

        {selectedLayerId && (
          <div className="flex items-center gap-1 bg-muted/80 rounded-full pl-2.5 pr-1 h-9 border border-primary/40 min-w-0 max-w-[140px] sm:max-w-[190px]">
            <button
              type="button"
              className="flex items-center gap-1.5 text-xs font-medium text-foreground truncate"
              onClick={onEditSelection}
              title={`Edit ${selectionTitle}`}
            >
              <PencilIcon className="size-3 text-primary flex-none" />
              <span className="truncate">{selectionTitle}</span>
            </button>
            <button
              type="button"
              className="p-1 text-muted-foreground hover:text-foreground rounded-full flex-none"
              onClick={onDeselect}
              title="Deselect"
            >
              <XIcon className="size-3.5" />
            </button>
          </div>
        )}
      </div>

      <div className="flex items-center gap-0.5 bg-muted/60 p-0.5 rounded-full border border-border/50 flex-none">
        <Button
          variant="ghost"
          size="icon"
          className="size-8 rounded-full disabled:opacity-30"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo"
        >
          <Undo2Icon className="size-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="size-8 rounded-full disabled:opacity-30"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo"
        >
          <Redo2Icon className="size-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="size-8 rounded-full"
          onClick={onFitView}
          title="Fit to view"
        >
          <Maximize2Icon className="size-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="size-8 rounded-full relative"
          onClick={onOpenLayers}
          title="Layers"
        >
          <LayersIcon className="size-4" />
          <CountBadge
            count={layerCount}
            className="bg-primary text-primary-foreground"
          />
        </Button>

        {/* In a menu so the bar fits on 375px wide phones. */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="size-8 rounded-full"
              title="More"
            >
              <MoreHorizontalIcon className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="end">
            {onStartDraw && (
              <DropdownMenuItem onClick={onStartDraw}>
                <PenToolIcon className="h-4 w-4 mr-2 text-muted-foreground" />
                Draw
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onClick={onOpenCanvasSettings}>
              <SlidersHorizontalIcon className="h-4 w-4 mr-2 text-muted-foreground" />
              Canvas Settings
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onOpenTemplates}>
              <LayoutTemplateIcon className="h-4 w-4 mr-2 text-muted-foreground" />
              Starter Templates
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}

function CountBadge({
  count,
  className,
}: {
  count: number;
  className: string;
}) {
  if (count <= 0) return null;
  return (
    <span
      className={cn(
        "absolute -top-1 -right-1 size-3.5 text-[9px] font-bold rounded-full flex items-center justify-center",
        className
      )}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}
