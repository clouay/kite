import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronsDownIcon,
  ChevronsUpIcon,
  ChevronUpIcon,
  CopyPlusIcon,
  EyeIcon,
  EyeOffIcon,
  FolderIcon,
  FolderOpenIcon,
  GripVerticalIcon,
  LayoutTemplateIcon,
  LockIcon,
  MoreVerticalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  UngroupIcon,
  UnlockIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  computeLayerDropTarget,
  computeNewLayerDataIndex,
  LayerRowRect,
} from "@/lib/image/layerReorder";
import { useImageEditorStore } from "@/lib/image/state";
import { Layer, LayerGroup, MaxLayers } from "@/lib/types/image.gen";
import { cn } from "@/lib/utils";
import { getLayerSubtitle, getLayerVisual } from "../layers";
import { LayerRow } from "./LayerRow";

export function LayersTab({
  onSelectLayer,
  onSwitchToAdd,
  hideHeader = false,
}: {
  onSelectLayer: (id: string) => void;
  onSwitchToAdd: () => void;
  onSwitchToSettings?: () => void;
  hideHeader?: boolean;
}) {
  const template = useImageEditorStore((s) => s.template);
  const selectedLayerId = useImageEditorStore((s) => s.selectedLayerId);
  const selectedLayerIds = useImageEditorStore((s) => s.selectedLayerIds);
  const toggleLayerSelection = useImageEditorStore(
    (s) => s.toggleLayerSelection
  );
  const selectLayerRange = useImageEditorStore((s) => s.selectLayerRange);
  const updateLayer = useImageEditorStore((s) => s.updateLayer);
  const updateLayers = useImageEditorStore((s) => s.updateLayers);
  const removeLayer = useImageEditorStore((s) => s.removeLayer);
  const duplicateLayer = useImageEditorStore((s) => s.duplicateLayer);
  const reorderLayer = useImageEditorStore((s) => s.reorderLayer);
  const selectGroup = useImageEditorStore((s) => s.selectGroup);
  const toggleGroupCollapsed = useImageEditorStore(
    (s) => s.toggleGroupCollapsed
  );
  const renameGroup = useImageEditorStore((s) => s.renameGroup);
  const ungroupLayers = useImageEditorStore((s) => s.ungroupLayers);
  const duplicateGroup = useImageEditorStore((s) => s.duplicateGroup);
  const removeGroup = useImageEditorStore((s) => s.removeGroup);
  const reorderGroup = useImageEditorStore((s) => s.reorderGroup);
  const lastAnchorIdRef = useRef<string | null>(null);

  const canvasRadius = template.data?.border_radius ?? 0;

  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    visualIndex: number;
    position: "top" | "bottom";
  } | null>(null);
  const [touchDrag, setTouchDrag] = useState<{
    layerId: string;
    left: number;
    width: number;
    height: number;
    clientY: number;
  } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState("");
  const renameInputRef = useRef<HTMLInputElement>(null);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupRenameText, setGroupRenameText] = useState("");
  const groupRenameInputRef = useRef<HTMLInputElement>(null);

  const startGroupRename = (group: LayerGroup) => {
    setEditingGroupId(group.id);
    setGroupRenameText(group.name);
  };

  const commitGroupRename = () => {
    if (editingGroupId && groupRenameText.trim()) {
      renameGroup(editingGroupId, groupRenameText.trim());
    }
    setEditingGroupId(null);
  };

  useEffect(() => {
    if (editingGroupId && groupRenameInputRef.current) {
      groupRenameInputRef.current.focus();
      groupRenameInputRef.current.select();
    }
  }, [editingGroupId]);

  const holdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoScrollRafRef = useRef<number | null>(null);
  const touchPendingRef = useRef(false);
  const touchActiveRef = useRef(false);
  const suppressClickRef = useRef(false);
  const suppressClickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const lastClientYRef = useRef(0);
  const pendingDropRef = useRef<{
    draggedId: string;
    newTargetDataIndex: number;
  } | null>(null);
  const touchCleanupRef = useRef<(() => void) | null>(null);

  const startRename = (layer: Layer) => {
    setEditingId(layer.id);
    setRenameText(layer.name);
  };

  const commitRename = () => {
    if (editingId && renameText.trim()) {
      updateLayer(editingId, { name: renameText.trim() });
    }
    setEditingId(null);
  };

  const cancelRename = () => {
    setEditingId(null);
  };

  useEffect(() => {
    if (editingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [editingId]);

  const layers = useMemo(
    () => [...template.data.layers].reverse(),
    [template.data.layers]
  );
  const layersRef = useRef(layers);
  layersRef.current = layers;

  useEffect(() => {
    return () => {
      touchCleanupRef.current?.();
      if (suppressClickTimerRef.current) {
        clearTimeout(suppressClickTimerRef.current);
      }
    };
  }, []);

  const updateTouchDropTarget = useCallback(
    (clientY: number, activeLayerId: string) => {
      const container = listRef.current;
      if (!container) return;
      const els = container.querySelectorAll<HTMLElement>(
        "[data-layer-row-id]"
      );
      const rowRects: LayerRowRect[] = [];
      els.forEach((el) => {
        const id = el.dataset.layerRowId;
        const visIdx = Number(el.dataset.layerRowIndex);
        if (!id || Number.isNaN(visIdx)) return;
        const rect = el.getBoundingClientRect();
        rowRects.push({
          id,
          visualIndex: visIdx,
          top: rect.top,
          height: rect.height,
        });
      });

      const currentLayers = layersRef.current;
      const fromVisIdx = currentLayers.findIndex((l) => l.id === activeLayerId);
      const res = computeLayerDropTarget(
        clientY,
        rowRects,
        activeLayerId,
        fromVisIdx,
        currentLayers.length
      );
      if (res) {
        setDropTarget({ visualIndex: res.visualIndex, position: res.position });
        pendingDropRef.current = {
          draggedId: activeLayerId,
          newTargetDataIndex: res.newTargetDataIndex,
        };
      } else {
        setDropTarget(null);
        pendingDropRef.current = null;
      }
    },
    []
  );

  const handleRowTouchStart = useCallback(
    (
      e: React.TouchEvent<HTMLDivElement>,
      layer: Layer,
      isDraggable: boolean
    ) => {
      if (!isDraggable || e.touches.length !== 1) return;
      const targetEl = e.target as HTMLElement | null;
      if (targetEl?.closest("button, input, textarea, [role='menuitem']")) {
        return;
      }

      touchCleanupRef.current?.();

      const touch = e.touches[0];
      const startX = touch.clientX;
      const startY = touch.clientY;
      const rowRect = e.currentTarget.getBoundingClientRect();

      lastClientYRef.current = startY;
      touchPendingRef.current = true;
      touchActiveRef.current = false;
      pendingDropRef.current = null;

      const stopAutoScroll = () => {
        if (autoScrollRafRef.current !== null) {
          cancelAnimationFrame(autoScrollRafRef.current);
          autoScrollRafRef.current = null;
        }
      };

      const startAutoScroll = () => {
        const tick = () => {
          if (!touchActiveRef.current) {
            autoScrollRafRef.current = null;
            return;
          }
          const viewport = scrollAreaRef.current?.querySelector<HTMLElement>(
            "[data-radix-scroll-area-viewport]"
          );
          if (viewport) {
            const rect = viewport.getBoundingClientRect();
            const y = lastClientYRef.current;
            const threshold = 55;
            let delta = 0;
            if (y < rect.top + threshold) {
              const intensity = Math.max(
                0.1,
                Math.min(1, (rect.top + threshold - y) / threshold)
              );
              delta = -Math.round(14 * intensity);
            } else if (y > rect.bottom - threshold) {
              const intensity = Math.max(
                0.1,
                Math.min(1, (y - (rect.bottom - threshold)) / threshold)
              );
              delta = Math.round(14 * intensity);
            }
            if (delta !== 0) {
              const prevScroll = viewport.scrollTop;
              viewport.scrollTop += delta;
              if (viewport.scrollTop !== prevScroll) {
                updateTouchDropTarget(lastClientYRef.current, layer.id);
              }
            }
          }
          autoScrollRafRef.current = requestAnimationFrame(tick);
        };
        autoScrollRafRef.current = requestAnimationFrame(tick);
      };

      const cleanup = () => {
        if (holdTimerRef.current) {
          clearTimeout(holdTimerRef.current);
          holdTimerRef.current = null;
        }
        stopAutoScroll();
        touchPendingRef.current = false;
        touchActiveRef.current = false;
        window.removeEventListener("touchmove", onTouchMove);
        window.removeEventListener("touchend", onTouchEnd);
        window.removeEventListener("touchcancel", onTouchEnd);
        touchCleanupRef.current = null;
      };

      const onTouchMove = (ev: TouchEvent) => {
        if (ev.touches.length !== 1) {
          if (!touchActiveRef.current) {
            cleanup();
          }
          return;
        }
        const t = ev.touches[0];
        lastClientYRef.current = t.clientY;
        if (!touchActiveRef.current) {
          if (Math.hypot(t.clientX - startX, t.clientY - startY) > 8) {
            cleanup();
          }
          return;
        }
        ev.preventDefault();
        ev.stopPropagation();
        setTouchDrag((prev) => (prev ? { ...prev, clientY: t.clientY } : prev));
        updateTouchDropTarget(t.clientY, layer.id);
      };

      const onTouchEnd = (ev: TouchEvent) => {
        const wasActive = touchActiveRef.current;
        const drop = pendingDropRef.current;
        cleanup();
        if (wasActive) {
          if (ev.type === "touchend" && drop) {
            reorderLayer(drop.draggedId, drop.newTargetDataIndex);
          }
          setDraggedId(null);
          setDropTarget(null);
          setTouchDrag(null);
          pendingDropRef.current = null;
          if (suppressClickTimerRef.current) {
            clearTimeout(suppressClickTimerRef.current);
          }
          suppressClickTimerRef.current = setTimeout(() => {
            suppressClickRef.current = false;
          }, 350);
        }
      };

      holdTimerRef.current = setTimeout(() => {
        holdTimerRef.current = null;
        touchPendingRef.current = false;
        touchActiveRef.current = true;
        suppressClickRef.current = true;
        if (
          typeof navigator !== "undefined" &&
          typeof navigator.vibrate === "function"
        ) {
          try {
            navigator.vibrate(12);
          } catch {
            // Ignore haptic vibration failures on restricted devices.
          }
        }
        setDraggedId(layer.id);
        setTouchDrag({
          layerId: layer.id,
          left: rowRect.left,
          width: rowRect.width,
          height: rowRect.height,
          clientY: lastClientYRef.current,
        });
        updateTouchDropTarget(lastClientYRef.current, layer.id);
        startAutoScroll();
      }, 220);

      window.addEventListener("touchmove", onTouchMove, { passive: false });
      window.addEventListener("touchend", onTouchEnd);
      window.addEventListener("touchcancel", onTouchEnd);
      touchCleanupRef.current = cleanup;
    },
    [reorderLayer, updateTouchDropTarget]
  );

  const touchDraggedLayer = touchDrag
    ? layers.find((l) => l.id === touchDrag.layerId) || null
    : null;

  const handleContainerDragOver = (e: React.DragEvent) => {
    if (!draggedId || !scrollAreaRef.current) return;
    const viewport = scrollAreaRef.current.querySelector<HTMLElement>(
      "[data-radix-scroll-area-viewport]"
    );
    if (!viewport) return;

    const rect = viewport.getBoundingClientRect();
    const mouseY = e.clientY;
    const topEdge = rect.top;
    const bottomEdge = rect.bottom;
    const threshold = 55;

    if (mouseY >= topEdge && mouseY < topEdge + threshold) {
      const intensity = Math.max(
        0.1,
        (topEdge + threshold - mouseY) / threshold
      );
      viewport.scrollTop -= Math.round(18 * intensity);
    } else if (mouseY <= bottomEdge && mouseY > bottomEdge - threshold) {
      const intensity = Math.max(
        0.1,
        (mouseY - (bottomEdge - threshold)) / threshold
      );
      viewport.scrollTop += Math.round(18 * intensity);
    }
  };

  const isSlotValid = useCallback(
    (slot: number, fromVisIdx: number | null): boolean => {
      if (fromVisIdx === null || fromVisIdx === -1) return false;
      if (slot === fromVisIdx || slot === fromVisIdx + 1) return false;
      if (slot < 0 || slot > layers.length) return false;

      const draggedLayer = template.data.layers.find(
        (l: Layer) => l.id === draggedId
      );
      if (!draggedLayer || draggedLayer.locked) return false;

      return true;
    },
    [layers.length, template.data.layers, draggedId]
  );

  const filteredLayers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return layers;
    return layers.filter((layer) => {
      const subtitle = getLayerSubtitle(layer) || "";
      return (
        layer.name.toLowerCase().includes(q) ||
        layer.type.toLowerCase().includes(q) ||
        subtitle.toLowerCase().includes(q)
      );
    });
  }, [layers, search]);

  const handleRowClick = (e: React.MouseEvent, layer: Layer) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (e.shiftKey && lastAnchorIdRef.current) {
      selectLayerRange(lastAnchorIdRef.current, layer.id);
    } else if (e.ctrlKey || e.metaKey) {
      toggleLayerSelection(layer.id);
      lastAnchorIdRef.current = layer.id;
    } else {
      onSelectLayer(layer.id);
      lastAnchorIdRef.current = layer.id;
    }
  };

  const groupMap = useMemo(
    () =>
      new Map<string, LayerGroup>(
        (template.data.groups || []).map((g: LayerGroup) => [g.id, g])
      ),
    [template.data.groups]
  );

  const fromVisIdx = useMemo(
    () => layers.findIndex((l) => l.id === draggedId),
    [layers, draggedId]
  );

  const renderLayerRow = (layer: Layer, reverseIdx: number) => {
    const actualIndex = template.data.layers.findIndex(
      (l: Layer) => l.id === layer.id
    );
    const isSelected =
      selectedLayerIds.includes(layer.id) || selectedLayerId === layer.id;
    const isDraggable = !editingId && !layer.locked && !search.trim();

    return (
      <LayerRow
        key={layer.id}
        layer={layer}
        reverseIdx={reverseIdx}
        actualIndex={actualIndex}
        totalLayersCount={template.data.layers.length}
        isSelected={isSelected}
        isEditing={editingId === layer.id}
        renameText={renameText}
        renameInputRef={renameInputRef}
        isDraggable={isDraggable}
        isTouchDragging={touchDrag?.layerId === layer.id}
        isDropTop={
          dropTarget?.visualIndex === reverseIdx &&
          dropTarget?.position === "top"
        }
        isDropBottom={
          dropTarget?.visualIndex === reverseIdx &&
          dropTarget?.position === "bottom"
        }
        onRenameTextChange={setRenameText}
        onStartRename={startRename}
        onCommitRename={commitRename}
        onCancelRename={cancelRename}
        onRowClick={handleRowClick}
        onTouchStart={(e) => handleRowTouchStart(e, layer, isDraggable)}
        onContextMenu={(e) => {
          if (touchPendingRef.current || touchActiveRef.current) {
            e.preventDefault();
          }
        }}
        onDragStart={(e) => {
          if (!isDraggable) {
            e.preventDefault();
            return;
          }
          setDraggedId(layer.id);
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", layer.id);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!draggedId || draggedId === layer.id || search.trim()) {
            if (dropTarget) setDropTarget(null);
            e.dataTransfer.dropEffect = "none";
            return;
          }
          const rect = e.currentTarget.getBoundingClientRect();
          const position: "top" | "bottom" =
            e.clientY < rect.top + rect.height / 2 ? "top" : "bottom";
          const targetSlot = position === "top" ? reverseIdx : reverseIdx + 1;

          if (isSlotValid(targetSlot, fromVisIdx)) {
            e.dataTransfer.dropEffect = "move";
            if (
              dropTarget?.visualIndex !== reverseIdx ||
              dropTarget?.position !== position
            ) {
              setDropTarget({ visualIndex: reverseIdx, position });
            }
          } else {
            e.dataTransfer.dropEffect = "none";
            if (dropTarget) setDropTarget(null);
          }
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) {
            if (dropTarget?.visualIndex === reverseIdx) {
              setDropTarget(null);
            }
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          if (!draggedId || draggedId === layer.id || search.trim()) {
            setDraggedId(null);
            setDropTarget(null);
            return;
          }
          const rect = e.currentTarget.getBoundingClientRect();
          const position: "top" | "bottom" =
            e.clientY < rect.top + rect.height / 2 ? "top" : "bottom";
          const targetSlot = position === "top" ? reverseIdx : reverseIdx + 1;

          const newTargetDataIndex = computeNewLayerDataIndex(
            fromVisIdx,
            targetSlot,
            template.data.layers.length
          );
          if (newTargetDataIndex !== null) {
            reorderLayer(draggedId, newTargetDataIndex);
          }
          setDraggedId(null);
          setDropTarget(null);
        }}
        onDragEnd={() => {
          setDraggedId(null);
          setDropTarget(null);
        }}
        onToggleVisible={(target) =>
          updateLayer(target.id, { visible: !target.visible })
        }
        onToggleLocked={(target) =>
          updateLayer(target.id, { locked: !target.locked })
        }
        onReorder={reorderLayer}
        onDuplicate={duplicateLayer}
        onRemove={removeLayer}
      />
    );
  };

  const renderGroupedList = () => {
    if (search.trim()) {
      return filteredLayers.map((layer, reverseIdx) =>
        renderLayerRow(layer, reverseIdx)
      );
    }

    type RenderBlock =
      | { kind: "single"; layer: Layer; reverseIdx: number }
      | {
          kind: "group";
          group: LayerGroup;
          items: Array<{ layer: Layer; reverseIdx: number }>;
        };

    const blocks: RenderBlock[] = [];
    for (let i = 0; i < filteredLayers.length; i++) {
      const layer = filteredLayers[i];
      const grp = layer.group_id ? groupMap.get(layer.group_id) : undefined;
      if (grp) {
        const last = blocks[blocks.length - 1];
        if (last && last.kind === "group" && last.group.id === grp.id) {
          last.items.push({ layer, reverseIdx: i });
          continue;
        }
        blocks.push({
          kind: "group",
          group: grp,
          items: [{ layer, reverseIdx: i }],
        });
      } else {
        blocks.push({ kind: "single", layer, reverseIdx: i });
      }
    }

    return blocks.map((block) => {
      if (block.kind === "single") {
        return renderLayerRow(block.layer, block.reverseIdx);
      }
      const { group, items } = block;
      const memberIds = items.map((x) => x.layer.id);
      const allHidden = items.every((x) => x.layer.visible === false);
      const allLocked = items.every((x) => !!x.layer.locked);
      const allSelected =
        items.length > 0 &&
        items.every((x) => selectedLayerIds.includes(x.layer.id));

      return (
        <div key={group.id} className="space-y-1">
          <div
            onClick={() => selectGroup(group.id)}
            className={cn(
              "group flex items-center justify-between p-2 rounded-md select-none cursor-pointer transition-colors",
              allSelected
                ? "bg-accent text-foreground ring-1 ring-primary/40 shadow-sm"
                : "bg-muted/30 hover:bg-muted/70 text-foreground"
            )}
          >
            <div className="flex items-center space-x-2 min-w-0 flex-1 mr-2">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleGroupCollapsed(group.id);
                }}
                className="p-0.5 text-muted-foreground hover:text-foreground rounded"
                aria-label={group.collapsed ? "Expand group" : "Collapse group"}
              >
                {group.collapsed ? (
                  <ChevronRightIcon className="h-4 w-4" />
                ) : (
                  <ChevronDownIcon className="h-4 w-4" />
                )}
              </button>

              <div className="rounded-md w-7 h-7 bg-muted flex justify-center items-center flex-none">
                {group.collapsed ? (
                  <FolderIcon className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <FolderOpenIcon className="h-4 w-4 text-muted-foreground" />
                )}
              </div>

              <div className="overflow-hidden flex-1 min-w-0 flex items-center gap-1.5">
                {editingGroupId === group.id ? (
                  <Input
                    ref={groupRenameInputRef}
                    value={groupRenameText}
                    onChange={(e) => setGroupRenameText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitGroupRename();
                      if (e.key === "Escape") setEditingGroupId(null);
                    }}
                    onBlur={commitGroupRename}
                    className="h-6 py-0 px-1 text-sm font-medium w-full"
                    onClick={(e) => e.stopPropagation()}
                  />
                ) : (
                  <>
                    <span
                      className="font-medium text-foreground leading-5 truncate text-sm"
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        startGroupRename(group);
                      }}
                      title="Double-click to rename group"
                    >
                      {group.name}
                    </span>
                    <Badge
                      variant="secondary"
                      className="text-[10px] px-1.5 py-0 font-normal flex-none"
                    >
                      {items.length}
                    </Badge>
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
                onClick={() => updateLayers(memberIds, { visible: allHidden })}
                title={allHidden ? "Show group" : "Hide group"}
              >
                {allHidden ? (
                  <EyeOffIcon className="h-4 w-4 text-muted-foreground/40" />
                ) : (
                  <EyeIcon className="h-4 w-4" />
                )}
              </Button>

              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                onClick={() => updateLayers(memberIds, { locked: !allLocked })}
                title={allLocked ? "Unlock group" : "Lock group"}
              >
                {allLocked ? (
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
                    title="Group options"
                  >
                    <MoreVerticalIcon className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    onClick={() => reorderGroup(group.id, "forward")}
                  >
                    <ChevronUpIcon className="mr-2 h-4 w-4" />
                    <span>Bring forward</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => reorderGroup(group.id, "front")}
                  >
                    <ChevronsUpIcon className="mr-2 h-4 w-4" />
                    <span>Bring to front</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => reorderGroup(group.id, "backward")}
                  >
                    <ChevronDownIcon className="mr-2 h-4 w-4" />
                    <span>Send backward</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => reorderGroup(group.id, "back")}
                  >
                    <ChevronsDownIcon className="mr-2 h-4 w-4" />
                    <span>Send to back</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={() => startGroupRename(group)}>
                    <PencilIcon className="mr-2 h-4 w-4" />
                    <span>Rename group</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => duplicateGroup(group.id)}>
                    <CopyPlusIcon className="mr-2 h-4 w-4" />
                    <span>Duplicate group</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => ungroupLayers(group.id)}>
                    <UngroupIcon className="mr-2 h-4 w-4" />
                    <span>Ungroup</span>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onClick={() => removeGroup(group.id)}
                  >
                    <Trash2Icon className="mr-2 h-4 w-4" />
                    <span>Delete group</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          {!group.collapsed && (
            <div className="ml-3 pl-2 border-l border-border/60 space-y-1">
              {items.map((item) => renderLayerRow(item.layer, item.reverseIdx))}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden">
      <div className={cn("flex-none", hideHeader ? "px-4 py-3" : "p-5")}>
        {!hideHeader && (
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="text-xl font-bold text-foreground">Layers</div>
              <Badge
                variant="secondary"
                className="text-xs px-2 py-0.5 font-normal font-mono"
              >
                {layers.length} / {MaxLayers}
              </Badge>
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="gap-1.5"
              onClick={onSwitchToAdd}
            >
              <PlusIcon className="h-4 w-4" />
              <span>Add Layer</span>
            </Button>
          </div>
        )}

        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Input
              placeholder="Search ..."
              className="pl-10"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <SearchIcon className="absolute size-5 left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          </div>
          {hideHeader && (
            <Button
              size="sm"
              variant="secondary"
              className="gap-1.5 flex-none h-10"
              onClick={onSwitchToAdd}
            >
              <PlusIcon className="h-4 w-4" />
              <span>Add</span>
            </Button>
          )}
        </div>
      </div>

      <ScrollArea
        ref={scrollAreaRef}
        onDragOver={handleContainerDragOver}
        className="flex-1 min-h-0 mr-1"
      >
        <div ref={listRef} className="space-y-1 pl-3 pr-2 pb-5">
          {filteredLayers.length === 0 && (
            <div className="text-center py-8 text-sm text-muted-foreground">
              {search.trim() ? `No layers match "${search}"` : "No layers yet"}
            </div>
          )}

          {renderGroupedList()}

          <div className="pt-3 mt-2 border-t border-border/50">
            <div className="px-2 pb-1.5 text-xs font-medium text-muted-foreground">
              Canvas base
            </div>
            <div
              onClick={() => onSelectLayer("canvas")}
              className={cn(
                "group flex items-center justify-between p-2 rounded-md select-none cursor-pointer transition-colors",
                selectedLayerId === "canvas"
                  ? "bg-accent text-foreground ring-1 ring-primary/40 shadow-sm"
                  : "hover:bg-muted/70 text-foreground"
              )}
            >
              <div className="flex items-center space-x-3 min-w-0 flex-1">
                <div
                  className="rounded-md w-8 h-8 flex justify-center items-center flex-none shadow-sm"
                  style={{ backgroundColor: "#475569" }}
                >
                  <LayoutTemplateIcon className="h-4 w-4 text-white" />
                </div>
                <div className="overflow-hidden flex-1">
                  <div className="font-medium text-foreground leading-5 truncate text-sm">
                    Canvas
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {template.width} × {template.height} px
                    {canvasRadius > 0 ? ` • ${canvasRadius}px radius` : ""}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </ScrollArea>

      {typeof document !== "undefined" &&
        touchDrag &&
        touchDraggedLayer &&
        (() => {
          const { icon: GhostIcon, color: ghostColor } = getLayerVisual(
            touchDraggedLayer.type,
            touchDraggedLayer.shape_type
          );
          const ghostSubtitle = getLayerSubtitle(touchDraggedLayer);
          return createPortal(
            <div
              className="pointer-events-none bg-popover/95 backdrop-blur-md ring-2 ring-primary shadow-xl rounded-md px-2 flex items-center justify-between select-none scale-[1.02]"
              style={{
                position: "fixed",
                top: touchDrag.clientY - touchDrag.height / 2,
                left: touchDrag.left,
                width: touchDrag.width,
                height: touchDrag.height,
                zIndex: 100,
              }}
            >
              <div className="flex items-center space-x-3 min-w-0 flex-1 mr-2">
                <div
                  className="rounded-md w-8 h-8 flex justify-center items-center flex-none shadow-sm"
                  style={{ backgroundColor: ghostColor }}
                >
                  <GhostIcon className="h-4 w-4 text-white" />
                </div>
                <div className="overflow-hidden flex-1 min-w-0">
                  <div className="font-medium text-foreground leading-5 truncate text-sm">
                    {touchDraggedLayer.name}
                  </div>
                  {ghostSubtitle && (
                    <div className="text-xs text-muted-foreground truncate">
                      {ghostSubtitle}
                    </div>
                  )}
                </div>
              </div>
              <GripVerticalIcon className="h-4 w-4 text-primary flex-none" />
            </div>,
            document.body
          );
        })()}
    </div>
  );
}
