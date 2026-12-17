import React, { ReactNode, useCallback, useRef, useState } from "react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuTrigger,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import {
  AlignCenterHorizontalIcon,
  CopyPlusIcon,
  Trash2Icon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  UnlockIcon,
  BringToFrontIcon,
  SendToBackIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  ClipboardPasteIcon,
  CopyIcon,
  Maximize2Icon,
  TypeIcon,
  SparklesIcon,
  SquareIcon,
  ImageIcon,
  ActivityIcon,
  TagIcon,
  ListOrderedIcon,
  MinusIcon,
  PenToolIcon,
  LayersIcon,
  GroupIcon,
  UngroupIcon,
} from "lucide-react";
import { useImageEditorStore } from "@/lib/image/state";
import { Layer } from "@/lib/types/image.gen";
import { createLayerFromPreset } from "./layers";

interface Props {
  children: ReactNode;
  onFitView?: () => void;
}

export default function ImageContextMenu({ children, onFitView }: Props) {
  const [open, setOpen] = useState(false);
  const [targetLayerId, setTargetLayerId] = useState<string | null>(null);
  const pressedPos = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const openedAtRef = useRef(0);

  const template = useImageEditorStore((s) => (open ? s.template : null));
  const selectedLayerId = useImageEditorStore((s) => s.selectedLayerId);
  const selectedLayerIds = useImageEditorStore((s) => s.selectedLayerIds);
  const setSelectedLayerId = useImageEditorStore((s) => s.setSelectedLayerId);
  const removeLayer = useImageEditorStore((s) => s.removeLayer);
  const removeLayers = useImageEditorStore((s) => s.removeLayers);
  const copyLayers = useImageEditorStore((s) => s.copyLayers);
  const pasteLayers = useImageEditorStore((s) => s.pasteLayers);
  const clipboardCount = useImageEditorStore((s) => s.clipboardLayers.length);
  const duplicateLayer = useImageEditorStore((s) => s.duplicateLayer);
  const duplicateLayers = useImageEditorStore((s) => s.duplicateLayers);
  const reorderLayer = useImageEditorStore((s) => s.reorderLayer);
  const updateLayer = useImageEditorStore((s) => s.updateLayer);
  const updateLayers = useImageEditorStore((s) => s.updateLayers);
  const alignLayers = useImageEditorStore((s) => s.alignLayers);
  const addLayer = useImageEditorStore((s) => s.addLayer);
  const groupLayers = useImageEditorStore((s) => s.groupLayers);
  const ungroupLayers = useImageEditorStore((s) => s.ungroupLayers);
  const selectGroup = useImageEditorStore((s) => s.selectGroup);

  const isBulkSelection =
    selectedLayerIds.length > 1 &&
    (!targetLayerId || selectedLayerIds.includes(targetLayerId));
  const activeLayerId = targetLayerId || selectedLayerId;
  const templateLayers = template?.data.layers || [];
  const selectedHasGroup = templateLayers.some(
    (l: Layer) => selectedLayerIds.includes(l.id) && Boolean(l.group_id)
  );
  const activeLayerIndex = activeLayerId
    ? templateLayers.findIndex((l: Layer) => l.id === activeLayerId)
    : -1;
  const activeLayer =
    activeLayerIndex >= 0 ? templateLayers[activeLayerIndex] : undefined;
  const activeLayerLocked = Boolean(activeLayer?.locked);
  const bulkAllLocked =
    isBulkSelection &&
    selectedLayerIds.every(
      (id) => templateLayers.find((l: Layer) => l.id === id)?.locked
    );

  const handleOpenChange = useCallback((isOpen: boolean) => {
    if (!isOpen) {
      setOpen(false);
      return;
    }
    openedAtRef.current = Date.now();
    setOpen(true);
  }, []);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent) => {
      pressedPos.current = { x: e.clientX, y: e.clientY };
      openedAtRef.current = Date.now();
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select")) {
        return;
      }
      const layerEl = el.closest("[data-layer-id]");
      if (layerEl) {
        const id = layerEl.getAttribute("data-layer-id");
        if (id) {
          setTargetLayerId(id);
          const currentSelected =
            useImageEditorStore.getState().selectedLayerIds;
          if (currentSelected.length <= 1 || !currentSelected.includes(id)) {
            setSelectedLayerId(id);
          }
          return;
        }
      }
      setTargetLayerId(null);
    },
    [setSelectedLayerId]
  );

  const handleAdd = useCallback(
    (type: Layer["type"]) => {
      const layerData = createLayerFromPreset(
        type,
        useImageEditorStore.getState().template
      );
      if (layerData) {
        addLayer(layerData);
      }
    },
    [addLayer]
  );

  const guardTouchReleaseDismiss = useCallback((e: Event) => {
    if (Date.now() - openedAtRef.current < 350) {
      e.preventDefault();
    }
  }, []);

  return (
    <ContextMenu modal={true} open={open} onOpenChange={handleOpenChange}>
      <ContextMenuTrigger asChild onContextMenu={handleContextMenu}>
        {children}
      </ContextMenuTrigger>
      <ContextMenuContent
        className="w-56"
        onPointerDownOutside={guardTouchReleaseDismiss}
        onInteractOutside={guardTouchReleaseDismiss}
      >
        {isBulkSelection ? (
          <>
            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground truncate">
              {selectedLayerIds.length} layers selected
            </div>
            <ContextMenuSeparator />
            <ContextMenuItem onClick={() => duplicateLayers(selectedLayerIds)}>
              <CopyPlusIcon className="mr-2 h-4 w-4" />
              <span>Duplicate {selectedLayerIds.length} Layers</span>
              <ContextMenuShortcut>Ctrl+D</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem onClick={() => copyLayers(selectedLayerIds)}>
              <CopyIcon className="mr-2 h-4 w-4" />
              <span>Copy {selectedLayerIds.length} Layers</span>
              <ContextMenuShortcut>Ctrl+C</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem
              disabled={clipboardCount === 0}
              onClick={() => pasteLayers()}
            >
              <ClipboardPasteIcon className="mr-2 h-4 w-4" />
              <span>Paste</span>
              <ContextMenuShortcut>Ctrl+V</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem onClick={() => groupLayers(selectedLayerIds)}>
              <GroupIcon className="mr-2 h-4 w-4" />
              <span>Group Layers</span>
              <ContextMenuShortcut>Ctrl+G</ContextMenuShortcut>
            </ContextMenuItem>
            {selectedHasGroup && (
              <ContextMenuItem onClick={() => ungroupLayers(selectedLayerIds)}>
                <UngroupIcon className="mr-2 h-4 w-4" />
                <span>Ungroup</span>
                <ContextMenuShortcut>Ctrl+Shift+G</ContextMenuShortcut>
              </ContextMenuItem>
            )}
            <ContextMenuItem
              onClick={() => updateLayers(selectedLayerIds, { visible: false })}
            >
              <EyeOffIcon className="mr-2 h-4 w-4" />
              <span>Hide Selected</span>
            </ContextMenuItem>
            <ContextMenuItem
              onClick={() => updateLayers(selectedLayerIds, { visible: true })}
            >
              <EyeIcon className="mr-2 h-4 w-4" />
              <span>Show Selected</span>
            </ContextMenuItem>
            <ContextMenuItem
              onClick={() => updateLayers(selectedLayerIds, { locked: true })}
            >
              <LockIcon className="mr-2 h-4 w-4" />
              <span>Lock Selected</span>
            </ContextMenuItem>
            <ContextMenuItem
              onClick={() => updateLayers(selectedLayerIds, { locked: false })}
            >
              <UnlockIcon className="mr-2 h-4 w-4" />
              <span>Unlock Selected</span>
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuSub>
              <ContextMenuSubTrigger disabled={bulkAllLocked}>
                <AlignCenterHorizontalIcon className="mr-2 h-4 w-4" />
                <span>Align Selection</span>
              </ContextMenuSubTrigger>
              <ContextMenuSubContent className="w-48">
                <ContextMenuItem
                  disabled={bulkAllLocked}
                  onClick={() => alignLayers(selectedLayerIds, "left")}
                >
                  <span>Left</span>
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={bulkAllLocked}
                  onClick={() => alignLayers(selectedLayerIds, "center-x")}
                >
                  <span>Center Horizontally</span>
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={bulkAllLocked}
                  onClick={() => alignLayers(selectedLayerIds, "right")}
                >
                  <span>Right</span>
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem
                  disabled={bulkAllLocked}
                  onClick={() => alignLayers(selectedLayerIds, "top")}
                >
                  <span>Top</span>
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={bulkAllLocked}
                  onClick={() => alignLayers(selectedLayerIds, "center-y")}
                >
                  <span>Center Vertically</span>
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={bulkAllLocked}
                  onClick={() => alignLayers(selectedLayerIds, "bottom")}
                >
                  <span>Bottom</span>
                </ContextMenuItem>
              </ContextMenuSubContent>
            </ContextMenuSub>
            <ContextMenuSeparator />
            <ContextMenuItem
              disabled={bulkAllLocked}
              className="text-destructive focus:text-destructive"
              onClick={() => removeLayers(selectedLayerIds)}
            >
              <Trash2Icon className="mr-2 h-4 w-4" />
              <span>Delete {selectedLayerIds.length} Layers</span>
              <ContextMenuShortcut>Del</ContextMenuShortcut>
            </ContextMenuItem>
          </>
        ) : activeLayer ? (
          <>
            <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground truncate">
              {activeLayer.name}
            </div>
            <ContextMenuSeparator />
            <ContextMenuItem onClick={() => duplicateLayer(activeLayer.id)}>
              <CopyPlusIcon className="mr-2 h-4 w-4" />
              <span>Duplicate</span>
              <ContextMenuShortcut>Ctrl+D</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem onClick={() => copyLayers([activeLayer.id])}>
              <CopyIcon className="mr-2 h-4 w-4" />
              <span>Copy</span>
              <ContextMenuShortcut>Ctrl+C</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem
              disabled={clipboardCount === 0}
              onClick={() => pasteLayers()}
            >
              <ClipboardPasteIcon className="mr-2 h-4 w-4" />
              <span>Paste</span>
              <ContextMenuShortcut>Ctrl+V</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem
              onClick={() =>
                updateLayer(activeLayer.id, { visible: !activeLayer.visible })
              }
            >
              {activeLayer.visible ? (
                <>
                  <EyeOffIcon className="mr-2 h-4 w-4" />
                  <span>Hide Layer</span>
                </>
              ) : (
                <>
                  <EyeIcon className="mr-2 h-4 w-4" />
                  <span>Show Layer</span>
                </>
              )}
            </ContextMenuItem>
            <ContextMenuItem
              onClick={() =>
                updateLayer(activeLayer.id, { locked: !activeLayer.locked })
              }
            >
              {activeLayer.locked ? (
                <>
                  <UnlockIcon className="mr-2 h-4 w-4" />
                  <span>Unlock Layer</span>
                </>
              ) : (
                <>
                  <LockIcon className="mr-2 h-4 w-4" />
                  <span>Lock Layer</span>
                </>
              )}
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem
              disabled={
                activeLayerLocked ||
                activeLayerIndex < 0 ||
                activeLayerIndex >= templateLayers.length - 1
              }
              onClick={() =>
                reorderLayer(activeLayer.id, templateLayers.length - 1)
              }
            >
              <BringToFrontIcon className="mr-2 h-4 w-4" />
              <span>Bring to Front</span>
            </ContextMenuItem>
            <ContextMenuItem
              disabled={
                activeLayerLocked ||
                activeLayerIndex < 0 ||
                activeLayerIndex >= templateLayers.length - 1
              }
              onClick={() => reorderLayer(activeLayer.id, activeLayerIndex + 1)}
            >
              <ChevronUpIcon className="mr-2 h-4 w-4" />
              <span>Bring Forward</span>
              <ContextMenuShortcut>]</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem
              disabled={activeLayerLocked || activeLayerIndex <= 0}
              onClick={() => reorderLayer(activeLayer.id, activeLayerIndex - 1)}
            >
              <ChevronDownIcon className="mr-2 h-4 w-4" />
              <span>Send Backward</span>
              <ContextMenuShortcut>[</ContextMenuShortcut>
            </ContextMenuItem>
            <ContextMenuItem
              disabled={activeLayerLocked || activeLayerIndex <= 0}
              onClick={() => reorderLayer(activeLayer.id, 0)}
            >
              <SendToBackIcon className="mr-2 h-4 w-4" />
              <span>Send to Back</span>
            </ContextMenuItem>
            {activeLayer.group_id && (
              <>
                <ContextMenuSeparator />
                <ContextMenuItem
                  onClick={() => selectGroup(activeLayer.group_id!)}
                >
                  <LayersIcon className="mr-2 h-4 w-4" />
                  <span>Select Group</span>
                </ContextMenuItem>
                <ContextMenuItem
                  onClick={() => ungroupLayers(activeLayer.group_id!)}
                >
                  <UngroupIcon className="mr-2 h-4 w-4" />
                  <span>Ungroup</span>
                  <ContextMenuShortcut>Ctrl+Shift+G</ContextMenuShortcut>
                </ContextMenuItem>
              </>
            )}
            <ContextMenuSeparator />
            <ContextMenuSub>
              <ContextMenuSubTrigger disabled={activeLayerLocked}>
                <AlignCenterHorizontalIcon className="mr-2 h-4 w-4" />
                <span>Align</span>
              </ContextMenuSubTrigger>
              <ContextMenuSubContent className="w-48">
                <ContextMenuItem
                  disabled={activeLayerLocked}
                  onClick={() => updateLayer(activeLayer.id, { x: 0 })}
                >
                  <span>Left</span>
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={activeLayerLocked}
                  onClick={() =>
                    updateLayer(activeLayer.id, {
                      x: Math.round(
                        (useImageEditorStore.getState().template.width -
                          activeLayer.width) /
                          2
                      ),
                    })
                  }
                >
                  <span>Center Horizontally</span>
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={activeLayerLocked}
                  onClick={() =>
                    updateLayer(activeLayer.id, {
                      x: Math.round(
                        useImageEditorStore.getState().template.width -
                          activeLayer.width
                      ),
                    })
                  }
                >
                  <span>Right</span>
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem
                  disabled={activeLayerLocked}
                  onClick={() => updateLayer(activeLayer.id, { y: 0 })}
                >
                  <span>Top</span>
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={activeLayerLocked}
                  onClick={() =>
                    updateLayer(activeLayer.id, {
                      y: Math.round(
                        (useImageEditorStore.getState().template.height -
                          activeLayer.height) /
                          2
                      ),
                    })
                  }
                >
                  <span>Center Vertically</span>
                </ContextMenuItem>
                <ContextMenuItem
                  disabled={activeLayerLocked}
                  onClick={() =>
                    updateLayer(activeLayer.id, {
                      y: Math.round(
                        useImageEditorStore.getState().template.height -
                          activeLayer.height
                      ),
                    })
                  }
                >
                  <span>Bottom</span>
                </ContextMenuItem>
                <ContextMenuSeparator />
                <ContextMenuItem
                  disabled={activeLayerLocked}
                  onClick={() => {
                    const t = useImageEditorStore.getState().template;
                    updateLayer(activeLayer.id, {
                      x: Math.round((t.width - activeLayer.width) / 2),
                      y: Math.round((t.height - activeLayer.height) / 2),
                    });
                  }}
                >
                  <span>Center on Canvas</span>
                </ContextMenuItem>
              </ContextMenuSubContent>
            </ContextMenuSub>
            <ContextMenuSeparator />
            <ContextMenuItem
              disabled={activeLayerLocked}
              className="text-destructive focus:text-destructive"
              onClick={() => {
                removeLayer(activeLayer.id);
                setSelectedLayerId(null);
              }}
            >
              <Trash2Icon className="mr-2 h-4 w-4" />
              <span>Delete</span>
              <ContextMenuShortcut>Del</ContextMenuShortcut>
            </ContextMenuItem>
          </>
        ) : (
          <>
            <ContextMenuSub>
              <ContextMenuSubTrigger>
                <SparklesIcon className="mr-2 h-4 w-4" />
                <span>Add Layer</span>
              </ContextMenuSubTrigger>
              <ContextMenuSubContent className="w-48">
                <ContextMenuItem onClick={() => handleAdd("background")}>
                  <LayersIcon className="mr-2 h-4 w-4" />
                  <span>Background</span>
                </ContextMenuItem>
                <ContextMenuItem onClick={() => handleAdd("text")}>
                  <TypeIcon className="mr-2 h-4 w-4" />
                  <span>Text</span>
                </ContextMenuItem>
                <ContextMenuItem onClick={() => handleAdd("shape")}>
                  <SquareIcon className="mr-2 h-4 w-4" />
                  <span>Shape</span>
                </ContextMenuItem>
                <ContextMenuItem onClick={() => handleAdd("image")}>
                  <ImageIcon className="mr-2 h-4 w-4" />
                  <span>Image</span>
                </ContextMenuItem>
                <ContextMenuItem onClick={() => handleAdd("progress_bar")}>
                  <ActivityIcon className="mr-2 h-4 w-4" />
                  <span>Progress Bar</span>
                </ContextMenuItem>
                <ContextMenuItem onClick={() => handleAdd("badge")}>
                  <TagIcon className="mr-2 h-4 w-4" />
                  <span>Badge</span>
                </ContextMenuItem>
                <ContextMenuItem onClick={() => handleAdd("repeater")}>
                  <ListOrderedIcon className="mr-2 h-4 w-4" />
                  <span>Repeater</span>
                </ContextMenuItem>
                <ContextMenuItem onClick={() => handleAdd("line")}>
                  <MinusIcon className="mr-2 h-4 w-4" />
                  <span>Line</span>
                </ContextMenuItem>
                <ContextMenuItem onClick={() => handleAdd("draw")}>
                  <PenToolIcon className="mr-2 h-4 w-4" />
                  <span>Draw</span>
                </ContextMenuItem>
              </ContextMenuSubContent>
            </ContextMenuSub>
            <ContextMenuItem
              disabled={clipboardCount === 0}
              onClick={() => pasteLayers()}
            >
              <ClipboardPasteIcon className="mr-2 h-4 w-4" />
              <span>Paste</span>
              <ContextMenuShortcut>Ctrl+V</ContextMenuShortcut>
            </ContextMenuItem>
            {onFitView && (
              <>
                <ContextMenuSeparator />
                <ContextMenuItem onClick={onFitView}>
                  <Maximize2Icon className="mr-2 h-4 w-4" />
                  <span>Fit View</span>
                </ContextMenuItem>
              </>
            )}
          </>
        )}
      </ContextMenuContent>
    </ContextMenu>
  );
}
