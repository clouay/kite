import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import env from "@/lib/env/client";
import {
  LayersIcon,
  BoxIcon,
  PlusIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  UnlockIcon,
  Trash2Icon,
  CopyIcon,
  CopyPlusIcon,
  XIcon,
  TypeIcon,
  SquareIcon,
  CircleIcon,
  StarIcon,
  ImageIcon,
  ActivityIcon,
  TagIcon,
  ListOrderedIcon,
  ChevronUpIcon,
  ChevronDownIcon,
  ChevronsUpIcon,
  ChevronsDownIcon,
  MoreVerticalIcon,
  GripVerticalIcon,
  LucideIcon,
  BracesIcon,
  PencilIcon,
  CheckIcon,
  MaximizeIcon,
  LayoutTemplateIcon,
  HexagonIcon,
  DiamondIcon,
  SearchIcon,
  ChevronRightIcon,
  SlidersHorizontalIcon,
  HelpCircleIcon,
  ExternalLinkIcon,
  PenToolIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ColorInput, toHexColor } from "./ColorPicker";
import {
  ColorPanelDock,
  ColorPanelProvider,
  useColorPanel,
} from "./ColorPanel";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NumberInput } from "@/components/ui/number-input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  useImageEditorStore,
  DEFAULT_PLACEHOLDER_PHOTO,
  extractPlaceholdersFromLayers,
} from "@/lib/image/state";
import {
  computeLayerDropTarget,
  computeNewLayerDataIndex,
  LayerRowRect,
} from "@/lib/image/layerReorder";
import { Layer } from "@/lib/types/image.gen";
import { TEMPLATE_PRESETS } from "@/lib/image/presets";
import ImageDrawPopout from "./ImageDrawPopout";
import { toast } from "sonner";
import {
  ADD_LAYER_SECTIONS,
  TransformControls,
  VariableFieldInput,
  createLayerFromPreset,
  getLayerDefinition,
  getLayerMeta,
  getLayerSubtitle,
  getLayerVisual,
} from "./layers";

export type ImageMenuTab = "layers" | "add" | "templates" | "settings";

interface Props {
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  activeTab?: ImageMenuTab;
  onTabChange?: (tab: ImageMenuTab) => void;
  forceAdvancedOpen?: boolean;
  onOpenOnboarding?: () => void;
}

export default function ImageMenu({
  selectedLayerId,
  onSelectLayer,
  activeTab,
  onTabChange,
  forceAdvancedOpen,
  onOpenOnboarding,
}: Props) {
  const [internalTab, setInternalTab] = useState<ImageMenuTab>("layers");
  const tab = activeTab ?? internalTab;

  const setTab = useCallback(
    (newTab: ImageMenuTab) => {
      if (activeTab === undefined) {
        setInternalTab(newTab);
      }
      onTabChange?.(newTab);
    },
    [activeTab, onTabChange]
  );

  const drawActive = useImageEditorStore((s) => s.drawSession.active);
  const startDrawMode = useImageEditorStore((s) => s.startDrawMode);
  const commitDrawSession = useImageEditorStore((s) => s.commitDrawSession);
  const selectedLayerIds = useImageEditorStore((s) => s.selectedLayerIds);

  const effectiveRailTab: ImageMenuTab | "draw" = drawActive
    ? "draw"
    : selectedLayerId === "canvas"
    ? "settings"
    : tab;

  const wrappedSetTab = useCallback(
    (newTab: ImageMenuTab) => {
      commitDrawSession();
      setTab(newTab);
      onSelectLayer(null);
    },
    [onSelectLayer, setTab, commitDrawSession]
  );

  return (
    <div className="hidden md:flex flex-none h-full min-h-0 overflow-hidden">
      {/* Icon Rail - Identical width and styling to FlowMenu */}
      <div className="flex-none flex flex-col justify-between bg-muted/50 h-full">
        <div className="flex-none flex flex-col items-center gap-1">
          <MenuTab
            id="layers"
            icon={LayersIcon}
            title="Layers"
            tab={effectiveRailTab}
            setTab={wrappedSetTab}
          />
          <MenuTab
            id="add"
            icon={BoxIcon}
            title="Add Layer"
            tab={effectiveRailTab}
            setTab={wrappedSetTab}
          />
          <MenuTab
            id="templates"
            icon={LayoutTemplateIcon}
            title="Starter Templates"
            tab={effectiveRailTab}
            setTab={wrappedSetTab}
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                data-onboarding="tab-draw"
                className={cn(
                  "p-3 cursor-pointer",
                  effectiveRailTab === "draw"
                    ? "text-foreground bg-background/50 border-l-[3px] border-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-background/20"
                )}
                onClick={() => {
                  if (drawActive) {
                    commitDrawSession();
                  } else {
                    startDrawMode({
                      targetLayerId: null,
                      tool: "draw",
                    });
                  }
                }}
                role="button"
              >
                <div className="relative">
                  <PenToolIcon className="size-8" />
                </div>
              </div>
            </TooltipTrigger>
            <TooltipContent side="right">Draw</TooltipContent>
          </Tooltip>
        </div>
        <div className="flex-none flex flex-col items-center gap-1">
          <MenuTab
            id="settings"
            icon={SlidersHorizontalIcon}
            title="Canvas Settings"
            tab={effectiveRailTab}
            setTab={wrappedSetTab}
          />
        </div>
      </div>

      {/* Docked Sidebar Panel - stays open in Draw mode so canvas never jumps */}
      <ColorPanelProvider selectedLayerId={selectedLayerId} tab={tab}>
        <div className="flex-none relative w-96 h-full min-h-0 overflow-hidden bg-muted/30">
          {drawActive ? (
            <ImageDrawPopout variant="sidebar" />
          ) : (
            <>
              {tab === "layers" && (
                <LayersTab
                  onSelectLayer={onSelectLayer}
                  onSwitchToAdd={() => setTab("add")}
                  onSwitchToSettings={() => setTab("settings")}
                />
              )}
              {tab === "add" && <AddLayerTab onSelectLayer={onSelectLayer} />}
              {tab === "templates" && <TemplatesTab />}
              {tab === "settings" && (
                <SettingsTab
                  forceAdvancedOpen={forceAdvancedOpen}
                  onOpenOnboarding={onOpenOnboarding}
                />
              )}

              {/* Properties Overlays - Exact same w-96 as FlowNodeEditor */}
              {selectedLayerIds.length > 1 ? (
                <MultiSelectionProperties
                  ids={selectedLayerIds}
                  onClose={() => onSelectLayer(null)}
                />
              ) : (
                selectedLayerId &&
                !(selectedLayerId === "canvas" && tab === "settings") &&
                (selectedLayerId === "canvas" ? (
                  <CanvasProperties
                    onClose={() => onSelectLayer(null)}
                    forceAdvancedOpen={forceAdvancedOpen}
                    onOpenOnboarding={onOpenOnboarding}
                  />
                ) : (
                  <LayerProperties
                    layerId={selectedLayerId}
                    onClose={() => onSelectLayer(null)}
                    forceAdvancedOpen={forceAdvancedOpen}
                  />
                ))
              )}

              {/* Color Panel Dock: bottom drawer inside the rail */}
              <ColorPanelDock />
            </>
          )}
        </div>
      </ColorPanelProvider>
    </div>
  );
}

function MenuTab({
  id,
  icon: Icon,
  title,
  tab,
  setTab,
}: {
  id: ImageMenuTab;
  icon: LucideIcon;
  title: string;
  tab: ImageMenuTab | "draw";
  setTab: (tab: ImageMenuTab) => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          data-onboarding={`tab-${id}`}
          className={cn(
            "p-3 cursor-pointer",
            tab === id
              ? "text-foreground bg-background/50 border-l-[3px] border-primary"
              : "text-muted-foreground hover:text-foreground hover:bg-background/20"
          )}
          onClick={() => setTab(id)}
          role="button"
        >
          <div className="relative">
            <Icon className="size-8" />
          </div>
        </div>
      </TooltipTrigger>
      <TooltipContent side="right">{title}</TooltipContent>
    </Tooltip>
  );
}

export function LayersTab({
  onSelectLayer,
  onSwitchToAdd,
  onSwitchToSettings,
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
  const removeLayer = useImageEditorStore((s) => s.removeLayer);
  const duplicateLayer = useImageEditorStore((s) => s.duplicateLayer);
  const reorderLayer = useImageEditorStore((s) => s.reorderLayer);
  const lastAnchorIdRef = useRef<string | null>(null);

  const canvasRadius =
    template.data?.border_radius ??
    template.data?.layers?.find((l: Layer) => l.type === "background")
      ?.border_radius ??
    0;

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
      const els = container.querySelectorAll<HTMLElement>("[data-layer-row-id]");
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
          const viewport =
            scrollAreaRef.current?.querySelector<HTMLElement>(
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
        setTouchDrag((prev) =>
          prev ? { ...prev, clientY: t.clientY } : prev
        );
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

  // Auto-scroll while dragging when approaching top or bottom of the scroll container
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
      // No-op: dragging to immediately before or after its current slot does not change position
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

  return (
    <div
      data-onboarding="layers-panel"
      className="w-full h-full flex flex-col min-h-0 overflow-hidden"
    >
      {/* Header */}
      <div className={cn("flex-none", hideHeader ? "px-4 py-3" : "p-5")}>
        {!hideHeader && (
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="text-xl font-bold text-foreground">Layers</div>
              <Badge
                variant="secondary"
                className="text-xs px-2 py-0.5 font-normal"
              >
                {layers.length}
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

      {/* Layers List with auto-scroll on drag */}
      <ScrollArea
        ref={scrollAreaRef}
        onDragOver={handleContainerDragOver}
        className="flex-1 min-h-0 mr-1"
      >
        <div
          ref={listRef}
          data-onboarding="layers-list"
          className="space-y-1 pl-3 pr-2 pb-5"
        >
          {filteredLayers.length === 0 && (
            <div className="text-center py-8 text-sm text-muted-foreground">
              No layers match &quot;{search}&quot;
            </div>
          )}

          {filteredLayers.map((layer, reverseIdx) => {
            const actualIndex = template.data.layers.findIndex(
              (l: Layer) => l.id === layer.id
            );
            const { icon: Icon, color } = getLayerVisual(
              layer.type,
              layer.shape_type
            );
            const isSelected =
              selectedLayerIds.includes(layer.id) ||
              selectedLayerId === layer.id;
            const subtitle = getLayerSubtitle(layer);
            const fromVisIdx = layers.findIndex((l) => l.id === draggedId);
            const isDraggable = !editingId && !layer.locked && !search.trim();

            const isDropTop =
              dropTarget?.visualIndex === reverseIdx &&
              dropTarget?.position === "top";
            const isDropBottom =
              dropTarget?.visualIndex === reverseIdx &&
              dropTarget?.position === "bottom";

            return (
              <div
                key={layer.id}
                data-layer-row-id={layer.id}
                data-layer-row-index={reverseIdx}
                data-vaul-no-drag={isDraggable ? "" : undefined}
                draggable={isDraggable}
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
                  const targetSlot =
                    position === "top" ? reverseIdx : reverseIdx + 1;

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
                  const targetSlot =
                    position === "top" ? reverseIdx : reverseIdx + 1;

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
                onClick={(e) => {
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
                }}
                className={cn(
                  "group relative flex items-center justify-between p-2 rounded-md select-none transition-colors",
                  isDraggable
                    ? "cursor-pointer active:cursor-grabbing [-webkit-touch-callout:none]"
                    : "cursor-default",
                  touchDrag?.layerId === layer.id &&
                    "opacity-40 ring-1 ring-primary/50",
                  isSelected
                    ? "bg-accent text-foreground ring-1 ring-primary/40 shadow-sm"
                    : "hover:bg-muted/70 text-foreground",
                  isDropTop &&
                    "border-t-2 border-t-primary shadow-[0_-2px_4px_rgba(var(--primary),0.2)]",
                  isDropBottom &&
                    "border-b-2 border-b-primary shadow-[0_2px_4px_rgba(var(--primary),0.2)]"
                )}
              >
                {/* Icon + Name / Subtitle (flush, matching FlowNodeExplorer) */}
                <div className="flex items-center space-x-3 min-w-0 flex-1 mr-2">
                  <div
                    className="rounded-md w-8 h-8 flex justify-center items-center flex-none shadow-sm"
                    style={{ backgroundColor: color }}
                  >
                    <Icon className="h-4 w-4 text-white" />
                  </div>

                  <div className="overflow-hidden flex-1 min-w-0">
                    {editingId === layer.id ? (
                      <Input
                        ref={renameInputRef}
                        value={renameText}
                        onChange={(e) => setRenameText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") commitRename();
                          if (e.key === "Escape") cancelRename();
                        }}
                        onBlur={commitRename}
                        className="h-6 py-0 px-1 text-sm font-medium w-full"
                        onClick={(e) => e.stopPropagation()}
                      />
                    ) : (
                      <>
                        <div
                          className="font-medium text-foreground leading-5 truncate select-none text-sm"
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            startRename(layer);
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

                {/* Right side controls: permanently exposed Eye + Lock + More */}
                <div
                  className="flex items-center space-x-0.5 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  {/* Visibility button: exposed */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateLayer(layer.id, { visible: !layer.visible });
                    }}
                    title={layer.visible ? "Hide layer" : "Show layer"}
                  >
                    {layer.visible ? (
                      <EyeIcon className="h-4 w-4" />
                    ) : (
                      <EyeOffIcon className="h-4 w-4 text-muted-foreground/40" />
                    )}
                  </Button>

                  {/* Lock button: exposed */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 text-muted-foreground hover:text-foreground"
                    onClick={(e) => {
                      e.stopPropagation();
                      updateLayer(layer.id, { locked: !layer.locked });
                    }}
                    title={layer.locked ? "Unlock layer" : "Lock layer"}
                  >
                    {layer.locked ? (
                      <LockIcon className="h-4 w-4 text-amber-500 hover:text-amber-400" />
                    ) : (
                      <UnlockIcon className="h-4 w-4 text-muted-foreground/60 hover:text-foreground" />
                    )}
                  </Button>

                  {/* Dropdown Menu for additional actions */}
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
                        disabled={
                          actualIndex >= template.data.layers.length - 1
                        }
                        onClick={() => reorderLayer(layer.id, actualIndex + 1)}
                      >
                        <ChevronUpIcon className="mr-2 h-4 w-4" />
                        <span>Bring forward</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={
                          actualIndex >= template.data.layers.length - 1
                        }
                        onClick={() =>
                          reorderLayer(
                            layer.id,
                            template.data.layers.length - 1
                          )
                        }
                      >
                        <ChevronsUpIcon className="mr-2 h-4 w-4" />
                        <span>Bring to front</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={actualIndex <= 0}
                        onClick={() => reorderLayer(layer.id, actualIndex - 1)}
                      >
                        <ChevronDownIcon className="mr-2 h-4 w-4" />
                        <span>Send backward</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={actualIndex <= 0}
                        onClick={() => reorderLayer(layer.id, 0)}
                      >
                        <ChevronsDownIcon className="mr-2 h-4 w-4" />
                        <span>Send to back</span>
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem onClick={() => startRename(layer)}>
                        <PencilIcon className="mr-2 h-4 w-4" />
                        <span>Rename</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => duplicateLayer(layer.id)}
                      >
                        <CopyPlusIcon className="mr-2 h-4 w-4" />
                        <span>Duplicate</span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() =>
                          updateLayer(layer.id, { locked: !layer.locked })
                        }
                      >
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
                        onClick={() => removeLayer(layer.id)}
                      >
                        <Trash2Icon className="mr-2 h-4 w-4" />
                        <span>Delete</span>
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>
            );
          })}

          {/* Canvas Base Card */}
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

export function AddLayerTab({
  onSelectLayer,
  hideHeader = false,
  onStartDraw,
}: {
  onSelectLayer: (id: string) => void;
  hideHeader?: boolean;
  onStartDraw?: () => void;
}) {
  const template = useImageEditorStore((s) => s.template);
  const addLayer = useImageEditorStore((s) => s.addLayer);
  const startDrawMode = useImageEditorStore((s) => s.startDrawMode);
  const [search, setSearch] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const toggleCollapsed = (title: string) =>
    setCollapsed((c) => ({ ...c, [title]: !c[title] }));

  const handleAdd = (type: string) => {
    if (type === "draw") {
      startDrawMode({
        targetLayerId: null,
        tool: "draw",
      });
      onStartDraw?.();
      return;
    }
    const item = createLayerFromPreset(type, template);
    if (item) {
      addLayer(item);
      const newId = useImageEditorStore.getState().selectedLayerId;
      if (newId) onSelectLayer(newId);
    }
  };

  const sections = ADD_LAYER_SECTIONS;

  const normalizedSearch = search.toLowerCase().trim();
  const filteredSections = sections
    .map((s) => ({
      ...s,
      items: s.items.filter(
        (item) =>
          item.title.toLowerCase().includes(normalizedSearch) ||
          item.description.toLowerCase().includes(normalizedSearch)
      ),
    }))
    .filter((s) => s.items.length > 0);

  return (
    <div
      data-onboarding="add-panel"
      className="w-full h-full flex flex-col min-h-0 overflow-hidden"
    >
      {/* Header exactly matching FlowNodeExplorer */}
      <div className={cn("flex-none", hideHeader ? "px-4 py-3" : "p-5")}>
        {!hideHeader && (
          <>
            <div className="text-xl font-bold text-foreground mb-2">
              Add Layer
            </div>
            <div className="text-muted-foreground mb-5">
              Choose an element to place on your canvas.
            </div>
          </>
        )}
        <div className="relative">
          <Input
            placeholder="Search ..."
            className="pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <SearchIcon className="absolute size-5 left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        </div>
      </div>

      {/* Sections and Items matching FlowNodeExplorer */}
      <ScrollArea className="flex-1 min-h-0 mr-1">
        <div className="space-y-3 pl-3 pr-1 pb-5">
          {filteredSections.map((section, i) => {
            const isCollapsed = !normalizedSearch && collapsed[section.title];
            return (
              <div key={i}>
                <button
                  type="button"
                  onClick={() => toggleCollapsed(section.title)}
                  className="w-full flex items-center gap-1 text-foreground font-medium mb-2 px-2 hover:text-foreground/80"
                >
                  {isCollapsed ? (
                    <ChevronRightIcon className="h-4 w-4 flex-none" />
                  ) : (
                    <ChevronDownIcon className="h-4 w-4 flex-none" />
                  )}
                  <span>{section.title}</span>
                  <span className="ml-auto text-muted-foreground text-sm font-normal">
                    {section.items.length}
                  </span>
                </button>
                {!isCollapsed && (
                  <div className="space-y-2">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <div
                          key={item.id}
                          data-onboarding={`add-preset-${item.id}`}
                          onClick={() => handleAdd(item.id)}
                          className="p-2 hover:bg-muted rounded-md relative select-none cursor-pointer"
                        >
                          <div className="flex items-start space-x-3">
                            <div
                              className="rounded-md w-8 h-8 flex justify-center items-center flex-none"
                              style={{ backgroundColor: item.color }}
                            >
                              <Icon className="h-5 w-5 text-white" />
                            </div>
                            <div className="overflow-hidden">
                              <div className="font-medium text-foreground leading-5 truncate mb-1">
                                {item.title}
                              </div>
                              <div className="text-sm text-muted-foreground">
                                {item.description}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}

export function TemplatesTab({
  hideHeader = false,
  onApply,
}: {
  hideHeader?: boolean;
  onApply?: () => void;
} = {}) {
  const applyPreset = useImageEditorStore((s) => s.applyPreset);

  const handleApplyPreset = (presetId: string) => {
    const preset = TEMPLATE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    applyPreset(preset);
    toast.success(`Applied "${preset.name}" template`, {
      action: {
        label: "Undo",
        onClick: () => useImageEditorStore.getState().undo(),
      },
    });
    onApply?.();
  };

  return (
    <div
      data-onboarding="templates-panel"
      className="w-full h-full flex flex-col min-h-0 overflow-hidden"
    >
      {!hideHeader && (
        <div className="p-5 flex-none">
          <div className="text-xl font-bold text-foreground mb-2">
            Starter Templates
          </div>
          <div className="text-muted-foreground">
            Replace the current canvas with a pre-built layout.
          </div>
        </div>
      )}

      <ScrollArea className="flex-1 min-h-0 mr-1">
        <div className="space-y-2 pl-3 pr-2 pb-5">
          {TEMPLATE_PRESETS.map((preset) => (
            <div
              key={preset.id}
              onClick={() => handleApplyPreset(preset.id)}
              className="p-2 hover:bg-muted rounded-md select-none cursor-pointer"
            >
              <div className="flex items-start space-x-3">
                <div
                  className="rounded-md w-8 h-8 flex justify-center items-center flex-none"
                  style={{ backgroundColor: "#5865F2" }}
                >
                  <LayoutTemplateIcon className="h-5 w-5 text-white" />
                </div>
                <div className="overflow-hidden flex-1">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="font-medium text-foreground leading-5 truncate">
                      {preset.name}
                    </div>
                    <span className="text-xs text-muted-foreground font-mono flex-none">
                      {preset.width}×{preset.height}
                    </span>
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {preset.description}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </ScrollArea>
    </div>
  );
}

export function SettingsTab({
  hideHeader = false,
  forceAdvancedOpen,
  onOpenOnboarding,
}: {
  hideHeader?: boolean;
  forceAdvancedOpen?: boolean;
  onOpenOnboarding?: () => void;
}) {
  return (
    <CanvasProperties
      className="relative w-full h-full flex flex-col min-h-0 overflow-hidden"
      hideHeader={hideHeader}
      forceAdvancedOpen={forceAdvancedOpen}
      onOpenOnboarding={onOpenOnboarding}
    />
  );
}

function getNestedValue(obj: any, path: string): any {
  if (!obj) return "";
  if (obj[path] !== undefined) return obj[path];
  const parts = path.split(".");
  let cur = obj;
  for (const p of parts) {
    if (cur == null || typeof cur !== "object") return "";
    cur = cur[p];
  }
  return cur !== undefined && cur !== null ? cur : "";
}

function setNestedValue(obj: any, path: string, value: any): any {
  const copy = JSON.parse(JSON.stringify(obj || {}));
  const parts = path.split(".");
  if (parts.length === 1) {
    copy[path] = value;
    return copy;
  }
  let cur = copy;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof cur[parts[i]] !== "object" || cur[parts[i]] === null) {
      cur[parts[i]] = {};
    }
    cur = cur[parts[i]];
  }
  cur[parts[parts.length - 1]] = value;
  return copy;
}

function deleteNestedValue(obj: any, path: string): any {
  const copy = JSON.parse(JSON.stringify(obj || {}));
  if (copy[path] !== undefined) {
    delete copy[path];
    return copy;
  }
  const parts = path.split(".");
  let cur = copy;
  for (let i = 0; i < parts.length - 1; i++) {
    if (cur == null || typeof cur !== "object") return copy;
    cur = cur[parts[i]];
  }
  if (cur && typeof cur === "object") {
    delete cur[parts[parts.length - 1]];
  }
  return copy;
}

export function CanvasProperties({
  onClose,
  className,
  hideHeader = false,
  forceAdvancedOpen,
  onOpenOnboarding,
}: {
  onClose?: () => void;
  className?: string;
  hideHeader?: boolean;
  forceAdvancedOpen?: boolean;
  onOpenOnboarding?: () => void;
}) {
  const template = useImageEditorStore((s) => s.template);
  const setName = useImageEditorStore((s) => s.setName);
  const setDescription = useImageEditorStore((s) => s.setDescription);
  const setDimensions = useImageEditorStore((s) => s.setDimensions);
  const setCanvasBorderRadius = useImageEditorStore(
    (s) => s.setCanvasBorderRadius
  );
  const setSampleData = useImageEditorStore((s) => s.setSampleData);
  const setFormat = useImageEditorStore((s) => s.setFormat);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    if (forceAdvancedOpen) {
      setShowAdvanced(true);
    }
  }, [forceAdvancedOpen]);

  const canvasRadius = template.data?.border_radius ?? 0;
  const maxRadius = Math.round(Math.min(template.width, template.height) / 2);

  const presets = [
    { label: "Rank & Level Card (850 × 280)", w: 850, h: 280 },
    { label: "Welcome Banner (800 × 360)", w: 800, h: 360 },
    { label: "Standard Card (800 × 400)", w: 800, h: 400 },
    { label: "Server Leaderboard (800 × 480)", w: 800, h: 480 },
    { label: "Level Up Announcement (800 × 260)", w: 800, h: 260 },
    { label: "Discord Welcome Banner (1200 × 400)", w: 1200, h: 400 },
    { label: "Discord Server Banner (960 × 540)", w: 960, h: 540 },
    { label: "Discord Embed Card (800 × 450)", w: 800, h: 450 },
    { label: "Discord Profile Banner (600 × 240)", w: 600, h: 240 },
    { label: "Discord Server Icon (512 × 512)", w: 512, h: 512 },
  ];

  const matchedPreset = presets.find(
    (p) => p.w === template.width && p.h === template.height
  );
  const selectedPresetValue = matchedPreset ? matchedPreset.label : "custom";

  const detectedMetaMap = useMemo(() => {
    return extractPlaceholdersFromLayers(template.data.layers);
  }, [template.data.layers]);

  const sampleData = template.sample_data || {};

  const allVarKeys = useMemo(() => {
    return Array.from(detectedMetaMap.keys());
  }, [detectedMetaMap]);

  const [viewMode, setViewMode] = useState<"fields" | "json">("fields");

  const [rawJson, setRawJson] = useState(() =>
    JSON.stringify(template.sample_data || {}, null, 2)
  );
  const [jsonError, setJsonError] = useState<string | null>(null);

  useEffect(() => {
    try {
      setRawJson(JSON.stringify(template.sample_data || {}, null, 2));
      setJsonError(null);
    } catch {
      // ignore
    }
  }, [template.sample_data]);

  const handleRawJsonChange = (val: string) => {
    setRawJson(val);
    try {
      const parsed = JSON.parse(val);
      setJsonError(null);
      setSampleData(parsed);
    } catch (e: any) {
      setJsonError(e.message);
    }
  };

  const handleVarChange = (key: string, val: string) => {
    let parsedVal: any = val;
    const trimmed = val.trim();
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try {
        parsedVal = JSON.parse(trimmed);
      } catch {
        parsedVal = val;
      }
    } else if (
      val !== "" &&
      !isNaN(Number(val)) &&
      !val.startsWith("0x")
    ) {
      parsedVal = Number(val);
    }
    const next = setNestedValue(sampleData, key, parsedVal);
    setSampleData(next);
  };

  const handleRemoveVar = (key: string) => {
    const next = deleteNestedValue(sampleData, key);
    setSampleData(next);
  };

  const colorPanel = useColorPanel();
  const tmplSlug =
    (template.name || "image")
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "") || "image";

  return (
    <div
      data-onboarding="canvas-panel"
      className={cn(
        "absolute top-0 left-0 w-96 h-full bg-background flex flex-col min-h-0 overflow-hidden z-20",
        className
      )}
    >
      <ScrollArea className="flex-1 min-h-0 w-full">
        <div className="p-5 space-y-5 pb-8">
          {/* Header Block */}
          <div className="flex-none">
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1.5">
                <div className="text-lg font-bold text-foreground">
                  Canvas settings
                </div>
                <a
                  href={`${env.NEXT_PUBLIC_DOCS_LINK}/image-generation/basics/canvas-dimensions`}
                  target="_blank"
                  rel="noreferrer"
                  title="View documentation"
                  className="inline-flex items-center"
                >
                  <HelpCircleIcon className="h-4 w-4 text-muted-foreground hover:text-foreground transition-colors" />
                </a>
              </div>
              {!hideHeader && onClose && (
                <XIcon
                  className="h-5 w-5 text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                  onClick={onClose}
                />
              )}
            </div>
            <div className="text-sm text-muted-foreground leading-relaxed mb-4">
              Configure template dimensions, corner rounding, and preview data.
            </div>
          </div>

          {/* Template Info */}
          <div className="space-y-3 pt-3 border-t border-border/50">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Template Name
              </Label>
              <Input
                value={template.name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Template name"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Description (Optional)
              </Label>
              <Input
                value={template.description || ""}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description"
              />
            </div>
          </div>

          {/* Canvas Size & Rounding */}
          <div
            data-onboarding="canvas-dimensions"
            className="space-y-4 pt-3 border-t border-border/50"
          >
            <div className="text-sm font-medium text-foreground">
              Canvas Dimensions
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Size Preset
              </Label>
              <Select
                value={selectedPresetValue}
                onValueChange={(val) => {
                  if (val === "custom") return;
                  const preset = presets.find((p) => p.label === val);
                  if (preset) setDimensions(preset.w, preset.h);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose a size preset..." />
                </SelectTrigger>
                <SelectContent>
                  {presets.map((p) => (
                    <SelectItem key={p.label} value={p.label}>
                      {p.label}
                    </SelectItem>
                  ))}
                  {!matchedPreset && (
                    <SelectItem value="custom">
                      Custom ({template.width} × {template.height})
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Width (px)
                </Label>
                <NumberInput
                  min={16}
                  max={2560}
                  value={template.width}
                  fallbackOnBlur={800}
                  onChange={(val) => setDimensions(val, template.height)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Height (px)
                </Label>
                <NumberInput
                  min={16}
                  max={2560}
                  value={template.height}
                  fallbackOnBlur={360}
                  onChange={(val) => setDimensions(template.width, val)}
                />
              </div>
            </div>

            <div data-onboarding="canvas-radius" className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  Corner Radius (px)
                </Label>
                <span className="text-xs text-muted-foreground font-mono">
                  {canvasRadius}px
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={maxRadius}
                  step={1}
                  value={canvasRadius}
                  onChange={(e) =>
                    setCanvasBorderRadius(parseInt(e.target.value) || 0)
                  }
                  className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
                />
                <NumberInput
                  min={0}
                  max={maxRadius}
                  value={canvasRadius}
                  onChange={(val) => setCanvasBorderRadius(val)}
                  className="w-16 h-8 text-xs font-mono text-center"
                />
              </div>
            </div>
          </div>

          {/* Sample Preview Data */}
          <div
            data-onboarding="canvas-sample-data"
            className="space-y-4 pt-3 border-t border-border/50"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-medium text-foreground">
                  Sample Preview Data
                </div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  Values for previewing variables on canvas.
                </div>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
                onClick={() =>
                  setViewMode(viewMode === "fields" ? "json" : "fields")
                }
              >
                {viewMode === "fields" ? (
                  <>
                    <BracesIcon className="h-3.5 w-3.5" />
                    <span>JSON</span>
                  </>
                ) : (
                  <>
                    <SlidersHorizontalIcon className="h-3.5 w-3.5" />
                    <span>Fields</span>
                  </>
                )}
              </Button>
            </div>

            {viewMode === "json" ? (
              <div className="space-y-2">
                <Textarea
                  value={rawJson}
                  onChange={(e) => handleRawJsonChange(e.target.value)}
                  rows={8}
                  className="font-mono text-xs leading-relaxed"
                  placeholder="{}"
                />
                {jsonError && (
                  <div className="text-xs text-destructive font-mono">
                    {jsonError}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {allVarKeys.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-border bg-muted/20 p-4 text-center space-y-1">
                    <div className="text-xs text-muted-foreground">
                      No dynamic inputs detected on this template.
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      Add{" "}
                      <code className="text-foreground">
                        {"{{placeholder}}"}
                      </code>{" "}
                      to any layer field to preview it here and expose it in
                      the Generate Image block.
                    </div>
                  </div>
                ) : (
                  allVarKeys.map((key) => {
                    const val = getNestedValue(sampleData, key);
                    const displayVal =
                      typeof val === "object"
                        ? JSON.stringify(val)
                        : String(val ?? "");

                    return (
                      <div key={key} className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs text-muted-foreground font-mono">
                            {`{{${key}}}`}
                          </Label>
                          <button
                            type="button"
                            className="text-muted-foreground hover:text-destructive text-xs"
                            onClick={() => handleRemoveVar(key)}
                            title="Reset sample value"
                          >
                            <XIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <Input
                          value={displayVal}
                          onChange={(e) => handleVarChange(key, e.target.value)}
                          placeholder={`Sample ${key}...`}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Collapsible Advanced Settings */}
          <Collapsible
            data-onboarding="canvas-advanced"
            open={showAdvanced}
            onOpenChange={setShowAdvanced}
            className="pt-2 border-t border-border/50"
          >
            <div className="flex items-center space-x-2">
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="space-x-2 -ml-2 font-medium"
                >
                  {showAdvanced ? (
                    <ChevronDownIcon className="h-4 w-4" />
                  ) : (
                    <ChevronRightIcon className="h-4 w-4" />
                  )}
                  <span>Advanced Settings</span>
                </Button>
              </CollapsibleTrigger>
            </div>

            <CollapsibleContent className="space-y-3 pt-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Developer IDs &amp; References
                </Label>
                <div className="flex gap-2 flex-wrap items-center">
                  {template.id && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(template.id);
                            toast.success("Template ID copied");
                          }}
                          className="bg-muted hover:bg-muted/80 text-foreground font-mono rounded px-2 py-1 text-xs flex items-center gap-1.5 transition-colors"
                        >
                          <CopyIcon className="h-3 w-3 text-muted-foreground" />
                          <span>{template.id}</span>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>Click to copy template ID</TooltipContent>
                    </Tooltip>
                  )}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(`{{${tmplSlug}}}`);
                          toast.success("Template tag copied");
                        }}
                        className="bg-primary/10 hover:bg-primary/20 text-primary font-mono rounded px-2 py-1 text-xs flex items-center gap-1.5 transition-colors"
                      >
                        <CopyIcon className="h-3 w-3 opacity-70" />
                        <span>{`{{${tmplSlug}}}`}</span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>Click to copy template tag</TooltipContent>
                  </Tooltip>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>

          {onOpenOnboarding && (
            <div className="pt-4 border-t border-border/50">
              <div className="font-medium text-foreground mb-1">
                Editor guide
              </div>
              <div className="text-muted-foreground text-sm mb-3">
                Walk through editor controls or open the documentation.
              </div>
              <div className="flex items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={onOpenOnboarding}
                >
                  Start walkthrough
                </Button>
                <a
                  href={`${env.NEXT_PUBLIC_DOCS_LINK}/image-generation/basics/overview`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm text-primary hover:underline"
                >
                  Read docs
                </a>
              </div>
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
export function LayerProperties({
  layerId,
  onClose,
  className,
  hideHeader = false,
  forceAdvancedOpen,
}: {
  layerId: string;
  onClose: () => void;
  className?: string;
  hideHeader?: boolean;
  forceAdvancedOpen?: boolean;
}) {
  const template = useImageEditorStore((s) => s.template);
  const updateLayer = useImageEditorStore((s) => s.updateLayer);
  const removeLayer = useImageEditorStore((s) => s.removeLayer);
  const duplicateLayer = useImageEditorStore((s) => s.duplicateLayer);
  const renameLayerId = useImageEditorStore((s) => s.renameLayerId);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    if (forceAdvancedOpen) {
      setShowAdvanced(true);
    }
  }, [forceAdvancedOpen]);

  // Hooks run before the early return, React needs the same ones on every
  // render, also once the layer is deleted.
  const colorPanel = useColorPanel();

  const layer = template.data.layers.find((l: Layer) => l.id === layerId);

  if (!layer) return null;

  const layerDef = getLayerDefinition(layer.type);
  const meta = getLayerMeta(layer.type);

  return (
    <div
      data-onboarding="layer-panel"
      className={cn(
        "absolute top-0 left-0 w-96 h-full bg-background flex flex-col min-h-0 overflow-hidden z-20",
        className
      )}
    >
      <ScrollArea className="flex-1 min-h-0 w-full">
        <div className="p-5 space-y-5 pb-8">
          {/* Header Block matching FlowNodeEditor pattern */}
          <div className="flex-none">
            {!hideHeader && (
              <div className="flex items-start justify-between mb-4">
                <div className="text-xl font-bold text-foreground">
                  Layer Settings
                </div>
                <XIcon
                  className="h-6 w-6 text-muted-foreground hover:text-foreground cursor-pointer"
                  onClick={onClose}
                />
              </div>
            )}

            <div className="mb-4">
              <div className="flex items-center gap-1.5 mb-1">
                <div className="text-lg font-bold text-foreground">
                  {meta.title}
                </div>
                {meta.docsPage && (
                  <a
                    href={meta.docsPage}
                    target="_blank"
                    rel="noreferrer"
                    title="View documentation"
                    className="inline-flex items-center"
                  >
                    <HelpCircleIcon className="h-4 w-4 text-muted-foreground hover:text-foreground transition-colors" />
                  </a>
                )}
              </div>
              <div className="text-sm text-muted-foreground leading-relaxed">
                {meta.description}
              </div>
            </div>
          </div>

          {/* Name & Visibility Toolbar */}
          <div className="space-y-3 pt-3 border-t border-border/50">
            <div
              data-onboarding="layer-visibility-lock"
              className="flex items-center space-x-2"
            >
              <Input
                value={layer.name}
                onChange={(e) =>
                  updateLayer(layer.id, { name: e.target.value })
                }
                className="flex-1"
                placeholder="Layer name"
              />
              <Button
                variant="outline"
                size="icon"
                className="flex-none"
                onClick={() =>
                  updateLayer(layer.id, { visible: !layer.visible })
                }
                title={layer.visible ? "Hide layer" : "Show layer"}
              >
                {layer.visible ? (
                  <EyeIcon className="h-4 w-4" />
                ) : (
                  <EyeOffIcon className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="flex-none"
                onClick={() => updateLayer(layer.id, { locked: !layer.locked })}
                title={layer.locked ? "Unlock layer" : "Lock layer"}
              >
                {layer.locked ? (
                  <LockIcon className="h-4 w-4 text-amber-500" />
                ) : (
                  <UnlockIcon className="h-4 w-4" />
                )}
              </Button>
            </div>

            {/* Opacity with Slider & Numeric Box */}
            <div data-onboarding="layer-opacity" className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">Opacity</Label>
                <span className="text-xs text-muted-foreground font-mono">
                  {Math.round((layer.opacity ?? 1) * 100)}%
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round((layer.opacity ?? 1) * 100)}
                  onChange={(e) => {
                    const pct = parseInt(e.target.value) || 0;
                    updateLayer(layer.id, { opacity: pct / 100 });
                  }}
                  className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
                />
                <NumberInput
                  min={0}
                  max={100}
                  value={Math.round((layer.opacity ?? 1) * 100)}
                  onChange={(val) =>
                    updateLayer(layer.id, { opacity: val / 100 })
                  }
                  className="w-16 h-8 text-xs font-mono text-center"
                />
              </div>
            </div>
          </div>

          {/* ==================== TYPE-SPECIFIC REGULAR SETTINGS ==================== */}
          {layerDef && (
            <div data-onboarding="layer-settings">
              <layerDef.SettingsComponent
                layer={layer}
                onUpdate={(data) => updateLayer(layer.id, data)}
                sampleData={template.sample_data || {}}
              />
            </div>
          )}

          {/* Transform & Dimensions (regular for all content layers; advanced for background) */}
          {layer.type !== "background" && (
            <div
              data-onboarding="layer-transform"
              className="pt-3 border-t border-border/50"
            >
              <TransformControls
                layer={layer}
                onUpdate={(data) => updateLayer(layer.id, data)}
              />
            </div>
          )}

          {/* ==================== COLLAPSIBLE ADVANCED SECTION ==================== */}
          <Collapsible
            data-onboarding="layer-advanced"
            open={showAdvanced}
            onOpenChange={setShowAdvanced}
            className="pt-2 border-t border-border/50"
          >
            <div className="flex items-center space-x-2">
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="space-x-2 -ml-2 font-medium"
                >
                  {showAdvanced ? (
                    <ChevronDownIcon className="h-4 w-4" />
                  ) : (
                    <ChevronRightIcon className="h-4 w-4" />
                  )}
                  <span>Advanced Settings</span>
                </Button>
              </CollapsibleTrigger>
            </div>

            <CollapsibleContent className="space-y-4 pt-3">
              {/* Conditional Decorators by Layer Type */}
              {layerDef?.AdvancedSettingsComponent && (
                <layerDef.AdvancedSettingsComponent
                  layer={layer}
                  onUpdate={(data) => updateLayer(layer.id, data)}
                  sampleData={template.sample_data || {}}
                />
              )}

              {/* Conditional Display (show_if) */}
              <div
                data-onboarding="layer-show-if"
                className="space-y-1.5 pt-2 border-t border-border/40"
              >
                <Label className="text-xs text-muted-foreground">
                  Only Show If Condition (Optional)
                </Label>
                <VariableFieldInput
                  value={layer.show_if || ""}
                  onChange={(show_if) => updateLayer(layer.id, { show_if })}
                  defaultVarName="condition"
                  placeholder="e.g. {{is_vip}}"
                />
                <div className="text-[11px] text-muted-foreground">
                  Layer will be hidden when this expression evaluates to false
                </div>
              </div>

              {/* Developer IDs & References */}
              <div
                data-onboarding="layer-id"
                className="space-y-2 pt-2 border-t border-border/40"
              >
                <Label className="text-xs text-muted-foreground">
                  Layer ID
                </Label>
                <div className="flex gap-2 flex-wrap items-center">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(layer.id);
                          toast.success("Layer ID copied");
                        }}
                        className="bg-muted hover:bg-muted/80 text-foreground font-mono rounded px-2 py-1 text-xs flex items-center gap-1.5 transition-colors"
                      >
                        <CopyIcon className="h-3 w-3 text-muted-foreground" />
                        <span>{layer.id}</span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>Click to copy layer ID</TooltipContent>
                  </Tooltip>
                </div>

                <div className="space-y-1.5 pt-1">
                  <Label className="text-xs text-muted-foreground">
                    Rename Layer ID
                  </Label>
                  <Input
                    value={layer.id}
                    onChange={(e) => {
                      const newId = e.target.value.trim().replace(/\s+/g, "_");
                      if (newId) renameLayerId(layer.id, newId);
                    }}
                    className="font-mono text-xs"
                    placeholder="layer_id"
                  />
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>

          {/* Layer Actions Footer */}
          <div
            data-onboarding="layer-actions"
            className="pt-3 border-t border-border/50"
          >
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => duplicateLayer(layer.id)}
                className="flex-1 flex gap-2"
              >
                <CopyPlusIcon className="h-4 w-4" />
                <span>Duplicate</span>
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  removeLayer(layer.id);
                  onClose();
                }}
                className="flex gap-2"
              >
                <Trash2Icon className="h-4 w-4" />
                <span>Delete</span>
              </Button>
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}

export function MultiSelectionProperties({
  ids,
  onClose,
}: {
  ids: string[];
  onClose: () => void;
}) {
  const template = useImageEditorStore((s) => s.template);
  const updateLayers = useImageEditorStore((s) => s.updateLayers);
  const duplicateLayers = useImageEditorStore((s) => s.duplicateLayers);
  const removeLayers = useImageEditorStore((s) => s.removeLayers);
  const alignLayers = useImageEditorStore((s) => s.alignLayers);

  const selectedSet = useMemo(() => new Set(ids), [ids]);
  const layers = useMemo(
    () => template.data.layers.filter((l: Layer) => selectedSet.has(l.id)),
    [template.data.layers, selectedSet]
  );

  if (layers.length <= 1) return null;

  const allHidden = layers.every((l: Layer) => l.visible === false);
  const allLocked = layers.every((l: Layer) => !!l.locked);
  const avgOpacity =
    layers.reduce((sum: number, l: Layer) => sum + (l.opacity ?? 1), 0) /
    layers.length;
  const opacityPct = Math.round(avgOpacity * 100);

  return (
    <div className="absolute top-0 left-0 w-96 h-full bg-background flex flex-col min-h-0 overflow-hidden z-20">
      <ScrollArea className="flex-1 min-h-0 w-full">
        <div className="p-5 space-y-5 pb-8">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="text-xl font-bold text-foreground">
                  Selected Layers
                </div>
                <Badge variant="secondary" className="text-xs font-mono">
                  {layers.length}
                </Badge>
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                Hold Shift or Ctrl/Cmd to add or remove layers, or drag a
                selection box on the canvas.
              </div>
            </div>
            <XIcon
              className="h-6 w-6 text-muted-foreground hover:text-foreground cursor-pointer flex-none"
              onClick={onClose}
            />
          </div>

          <div className="space-y-2 pt-3 border-t border-border/50">
            <Label className="text-xs text-muted-foreground">
              Bulk Visibility &amp; Lock
            </Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => updateLayers(ids, { visible: allHidden })}
              >
                {allHidden ? (
                  <>
                    <EyeIcon className="h-4 w-4" />
                    <span>Show All</span>
                  </>
                ) : (
                  <>
                    <EyeOffIcon className="h-4 w-4" />
                    <span>Hide All</span>
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => updateLayers(ids, { locked: !allLocked })}
              >
                {allLocked ? (
                  <>
                    <UnlockIcon className="h-4 w-4" />
                    <span>Unlock All</span>
                  </>
                ) : (
                  <>
                    <LockIcon className="h-4 w-4" />
                    <span>Lock All</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-border/50">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">
                Group Opacity
              </Label>
              <span className="text-xs text-muted-foreground font-mono">
                {opacityPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={opacityPct}
              onChange={(e) =>
                updateLayers(ids, {
                  opacity: Math.max(0, Math.min(1, parseInt(e.target.value, 10) / 100)),
                })
              }
              className="w-full accent-primary h-2 bg-muted rounded cursor-pointer"
            />
          </div>

          <div className="space-y-2 pt-3 border-t border-border/50">
            <Label className="text-xs text-muted-foreground">
              Align Selection
            </Label>
            <div className="grid grid-cols-3 gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8"
                onClick={() => alignLayers(ids, "left")}
              >
                Left
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8"
                onClick={() => alignLayers(ids, "center-x")}
              >
                Center H
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8"
                onClick={() => alignLayers(ids, "right")}
              >
                Right
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8"
                onClick={() => alignLayers(ids, "top")}
              >
                Top
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8"
                onClick={() => alignLayers(ids, "center-y")}
              >
                Middle V
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8"
                onClick={() => alignLayers(ids, "bottom")}
              >
                Bottom
              </Button>
            </div>
            {layers.length >= 3 && (
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs h-8"
                  onClick={() => alignLayers(ids, "distribute-x")}
                >
                  Distribute H
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs h-8"
                  onClick={() => alignLayers(ids, "distribute-y")}
                >
                  Distribute V
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-3 border-t border-border/50">
            <Label className="text-xs text-muted-foreground">Included</Label>
            <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
              {layers.map((l: Layer) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between text-xs px-2 py-1 rounded bg-muted/40"
                >
                  <span className="truncate">{l.name}</span>
                  <span className="text-[11px] text-muted-foreground ml-2 shrink-0">
                    {l.type}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-border/50">
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => duplicateLayers(ids)}
                className="flex-1 flex gap-2"
              >
                <CopyPlusIcon className="h-4 w-4" />
                <span>Duplicate {layers.length}</span>
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  removeLayers(ids);
                  onClose();
                }}
                className="flex gap-2"
              >
                <Trash2Icon className="h-4 w-4" />
                <span>Delete</span>
              </Button>
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
