import React from "react";
import {
  ChevronDownIcon,
  ChevronsDownIcon,
  ChevronsUpIcon,
  ChevronUpIcon,
  CopyPlusIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  MoreVerticalIcon,
  PencilIcon,
  Trash2Icon,
  UnlockIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Layer } from "@/lib/types/image.gen";
import { cn } from "@/lib/utils";
import { getLayerSubtitle, getLayerVisual } from "../layers";

interface LayerRowProps {
  layer: Layer;
  reverseIdx: number;
  actualIndex: number;
  totalLayersCount: number;
  isSelected: boolean;
  isEditing: boolean;
  renameText: string;
  renameInputRef: React.RefObject<HTMLInputElement | null>;
  isDraggable: boolean;
  isTouchDragging: boolean;
  isDropTop: boolean;
  isDropBottom: boolean;
  onRenameTextChange: (text: string) => void;
  onStartRename: (layer: Layer) => void;
  onCommitRename: () => void;
  onCancelRename: () => void;
  onRowClick: (e: React.MouseEvent, layer: Layer) => void;
  onTouchStart: (e: React.TouchEvent<HTMLDivElement>) => void;
  onContextMenu: (e: React.MouseEvent<HTMLDivElement>) => void;
  onDragStart: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragOver: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragLeave: (e: React.DragEvent<HTMLDivElement>) => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
  onToggleVisible: (layer: Layer) => void;
  onToggleLocked: (layer: Layer) => void;
  onReorder: (layerId: string, targetDataIndex: number) => void;
  onDuplicate: (layerId: string) => void;
  onRemove: (layerId: string) => void;
}

export function LayerRow({
  layer,
  reverseIdx,
  actualIndex,
  totalLayersCount,
  isSelected,
  isEditing,
  renameText,
  renameInputRef,
  isDraggable,
  isTouchDragging,
  isDropTop,
  isDropBottom,
  onRenameTextChange,
  onStartRename,
  onCommitRename,
  onCancelRename,
  onRowClick,
  onTouchStart,
  onContextMenu,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onDragEnd,
  onToggleVisible,
  onToggleLocked,
  onReorder,
  onDuplicate,
  onRemove,
}: LayerRowProps) {
  const { icon: Icon, color } = getLayerVisual(layer.type, layer.shape_type);
  const subtitle = getLayerSubtitle(layer);

  return (
    <div
      data-layer-row-id={layer.id}
      data-layer-row-index={reverseIdx}
      data-vaul-no-drag={isDraggable ? "" : undefined}
      draggable={isDraggable}
      onTouchStart={onTouchStart}
      onContextMenu={onContextMenu}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      onClick={(e) => onRowClick(e, layer)}
      className={cn(
        "group relative flex items-center justify-between p-2 rounded-md select-none transition-colors",
        isDraggable
          ? "cursor-pointer active:cursor-grabbing [-webkit-touch-callout:none]"
          : "cursor-default",
        isTouchDragging && "opacity-40 ring-1 ring-primary/50",
        isSelected
          ? "bg-accent text-foreground ring-1 ring-primary/40 shadow-sm"
          : "hover:bg-muted/70 text-foreground",
        isDropTop &&
          "border-t-2 border-t-primary shadow-[0_-2px_4px_rgba(var(--primary),0.2)]",
        isDropBottom &&
          "border-b-2 border-b-primary shadow-[0_2px_4px_rgba(var(--primary),0.2)]"
      )}
    >
      <div className="flex items-center space-x-3 min-w-0 flex-1 mr-2">
        <div
          className="rounded-md w-8 h-8 flex justify-center items-center flex-none shadow-sm"
          style={{ backgroundColor: color }}
        >
          <Icon className="h-4 w-4 text-white" />
        </div>

        <div className="overflow-hidden flex-1 min-w-0">
          {isEditing ? (
            <Input
              ref={renameInputRef}
              value={renameText}
              onChange={(e) => onRenameTextChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onCommitRename();
                if (e.key === "Escape") onCancelRename();
              }}
              onBlur={onCommitRename}
              className="h-6 py-0 px-1 text-sm font-medium w-full"
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <>
              <div
                className="font-medium text-foreground leading-5 truncate select-none text-sm"
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  onStartRename(layer);
                }}
                title="Double-click to rename"
              >
                {layer.name}
              </div>
              {subtitle && (
                <div className="text-xs text-muted-foreground truncate select-none">
                  {subtitle}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <div
        className="flex items-center space-x-0.5 shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-foreground"
          onClick={(e) => {
            e.stopPropagation();
            onToggleVisible(layer);
          }}
          title={layer.visible ? "Hide layer" : "Show layer"}
        >
          {layer.visible ? (
            <EyeIcon className="h-4 w-4" />
          ) : (
            <EyeOffIcon className="h-4 w-4 text-muted-foreground/40" />
          )}
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-muted-foreground hover:text-foreground"
          onClick={(e) => {
            e.stopPropagation();
            onToggleLocked(layer);
          }}
          title={layer.locked ? "Unlock layer" : "Lock layer"}
        >
          {layer.locked ? (
            <LockIcon className="h-4 w-4 text-amber-500 hover:text-amber-400" />
          ) : (
            <UnlockIcon className="h-4 w-4 text-muted-foreground/60 hover:text-foreground" />
          )}
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-7 w-7 text-muted-foreground hover:text-foreground data-[state=open]:text-foreground"
              title="More options"
            >
              <MoreVerticalIcon className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem
              disabled={actualIndex >= totalLayersCount - 1}
              onClick={() => onReorder(layer.id, actualIndex + 1)}
            >
              <ChevronUpIcon className="mr-2 h-4 w-4" />
              <span>Bring forward</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={actualIndex >= totalLayersCount - 1}
              onClick={() => onReorder(layer.id, totalLayersCount - 1)}
            >
              <ChevronsUpIcon className="mr-2 h-4 w-4" />
              <span>Bring to front</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={actualIndex <= 0}
              onClick={() => onReorder(layer.id, actualIndex - 1)}
            >
              <ChevronDownIcon className="mr-2 h-4 w-4" />
              <span>Send backward</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              disabled={actualIndex <= 0}
              onClick={() => onReorder(layer.id, 0)}
            >
              <ChevronsDownIcon className="mr-2 h-4 w-4" />
              <span>Send to back</span>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => onStartRename(layer)}>
              <PencilIcon className="mr-2 h-4 w-4" />
              <span>Rename</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onDuplicate(layer.id)}>
              <CopyPlusIcon className="mr-2 h-4 w-4" />
              <span>Duplicate</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => onToggleLocked(layer)}>
              {layer.locked ? (
                <>
                  <UnlockIcon className="mr-2 h-4 w-4" />
                  <span>Unlock</span>
                </>
              ) : (
                <>
                  <LockIcon className="mr-2 h-4 w-4" />
                  <span>Lock</span>
                </>
              )}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onClick={() => onRemove(layer.id)}
            >
              <Trash2Icon className="mr-2 h-4 w-4" />
              <span>Delete</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
