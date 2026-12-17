import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Node,
  NodeChange,
  ReactFlow,
  ReactFlowProvider,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/base.css";
import { useHookedTheme } from "@/lib/hooks/theme";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import {
  CanvasInteractionMode,
  loadCanvasInteractionMode,
  saveCanvasInteractionMode,
} from "@/lib/image/interactionMode";
import {
  computeMarqueeHits,
  expandSelectionToGroups,
} from "@/lib/image/selection";
import {
  resolvePreviewSampleData,
  useImageEditorStore,
} from "@/lib/image/state";
import {
  clampViewportToExtent,
  computeCanvasTranslateExtent,
  computeCanvasZoomBounds,
  computeTwoFingerViewport,
  getTouchMidpointAndDistance,
} from "@/lib/image/viewportGesture";
import { useEditorSettingsStore } from "@/lib/state/editorSettings";
import { Layer } from "@/lib/types/image.gen";
import { cn } from "@/lib/utils";
import ImageContextMenu from "./ImageContextMenu";
import { CanvasControls } from "./canvas/CanvasControls";
import { nodeTypes } from "./canvas/CanvasNodes";
import { CanvasOverlays } from "./canvas/CanvasOverlays";
import { buildNodes, computeSnapAdjustment } from "./canvas/canvasUtils";
import {
  BoundingBox,
  ImageCanvasApi,
  ImageCanvasProps,
  MarqueeRect,
  MultiDragSnapshot,
  SnapGuide,
} from "./canvas/types";
import { useCanvasKeyboardShortcuts } from "./canvas/useCanvasKeyboardShortcuts";

export type { ImageCanvasApi, SnapGuide };

function InnerImageCanvas({
  apiRef,
  onLayerTap,
  interactionMode: interactionModeProp,
  onInteractionModeChange,
}: ImageCanvasProps) {
  const { theme } = useHookedTheme();
  const guideColor =
    theme === "dark" ? "rgba(255, 255, 255, 0.92)" : "rgba(0, 0, 0, 0.85)";
  const guideShadow =
    theme === "dark"
      ? "0 0 3px rgba(0, 0, 0, 0.65)"
      : "0 0 3px rgba(255, 255, 255, 0.75)";
  const isMobile = useIsMobile();
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);
  const isTouchCanvas = isMobile || isCoarsePointer;
  const { fitView, screenToFlowPosition, getViewport, setViewport } =
    useReactFlow();
  const containerRef = useRef<HTMLDivElement>(null);
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      setViewportSize((prev) =>
        prev.width === rect.width && prev.height === rect.height
          ? prev
          : { width: rect.width, height: rect.height }
      );
    };
    updateSize();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia("(pointer: coarse)");
    const update = () => setIsCoarsePointer(mql.matches);
    update();
    mql.addEventListener("change", update);
    return () => mql.removeEventListener("change", update);
  }, []);

  const undo = useImageEditorStore((s) => s.undo);
  const redo = useImageEditorStore((s) => s.redo);
  const canUndo = useImageEditorStore((s) => s.canUndo());
  const canRedo = useImageEditorStore((s) => s.canRedo());
  const selectedLayerId = useImageEditorStore((s) => s.selectedLayerId);
  const selectedLayerIds = useImageEditorStore((s) => s.selectedLayerIds);
  const setSelectedLayerId = useImageEditorStore((s) => s.setSelectedLayerId);
  const setSelectedLayerIds = useImageEditorStore((s) => s.setSelectedLayerIds);
  const toggleLayerSelection = useImageEditorStore(
    (s) => s.toggleLayerSelection
  );
  const removeLayer = useImageEditorStore((s) => s.removeLayer);
  const removeLayers = useImageEditorStore((s) => s.removeLayers);
  const updateLayerTransient = useImageEditorStore(
    (s) => s.updateLayerTransient
  );
  const updateLayersTransient = useImageEditorStore(
    (s) => s.updateLayersTransient
  );
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const template = useImageEditorStore((s) => s.template);

  const zoomBounds = useMemo(
    () =>
      computeCanvasZoomBounds(
        template.width,
        template.height,
        viewportSize.width,
        viewportSize.height
      ),
    [template.width, template.height, viewportSize.width, viewportSize.height]
  );

  const translateExtent = useMemo(
    () =>
      computeCanvasTranslateExtent(
        template.width,
        template.height,
        viewportSize.width,
        viewportSize.height,
        zoomBounds.minZoom
      ),
    [
      template.width,
      template.height,
      viewportSize.width,
      viewportSize.height,
      zoomBounds.minZoom,
    ]
  );

  const boundsRef = useRef({ zoomBounds, translateExtent, viewportSize });
  boundsRef.current = { zoomBounds, translateExtent, viewportSize };

  useEffect(() => {
    if (viewportSize.width <= 0 || viewportSize.height <= 0) return;
    const cur = getViewport();
    const clamped = clampViewportToExtent(
      cur,
      viewportSize.width,
      viewportSize.height,
      zoomBounds.minZoom,
      zoomBounds.maxZoom,
      translateExtent
    );
    if (
      Math.abs(clamped.zoom - cur.zoom) > 0.001 ||
      Math.abs(clamped.x - cur.x) > 0.5 ||
      Math.abs(clamped.y - cur.y) > 0.5
    ) {
      setViewport(clamped);
    }
  }, [
    viewportSize.width,
    viewportSize.height,
    zoomBounds.minZoom,
    zoomBounds.maxZoom,
    translateExtent,
    getViewport,
    setViewport,
  ]);

  const drawSessionActive = useImageEditorStore((s) => s.drawSession.active);
  const drawPanMode = useImageEditorStore((s) => s.drawSession.isPanning);
  const setDrawPanning = useImageEditorStore((s) => s.setDrawPanning);
  const toggleDrawPanning = useImageEditorStore((s) => s.toggleDrawPanning);
  const commitDrawSession = useImageEditorStore((s) => s.commitDrawSession);

  const settings = useEditorSettingsStore((s) => s.values);

  const [localInteractionMode, setLocalInteractionMode] =
    useState<CanvasInteractionMode>("select");
  const interactionMode = interactionModeProp ?? localInteractionMode;
  const [spacePanning, setSpacePanning] = useState(false);
  const [marqueeRect, setMarqueeRect] = useState<MarqueeRect | null>(null);
  const didMarqueeRef = useRef(false);
  const multiDragRef = useRef<MultiDragSnapshot | null>(null);
  const isDraggingNodesRef = useRef(false);
  const dragPendingUpdatesRef = useRef<Record<
    string,
    { x: number; y: number }
  > | null>(null);
  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);
  const snapGuidesRef = useRef<SnapGuide[]>([]);
  const groupBoxRef = useRef<HTMLDivElement>(null);

  const setSnapGuidesIfChanged = useCallback((next: SnapGuide[]) => {
    const prev = snapGuidesRef.current;
    if (
      prev.length === next.length &&
      prev.every(
        (g, i) =>
          g.orientation === next[i].orientation &&
          g.position === next[i].position
      )
    ) {
      return;
    }
    snapGuidesRef.current = next;
    setSnapGuides(next);
  }, []);

  useEffect(() => {
    if (interactionModeProp === undefined) {
      setLocalInteractionMode(loadCanvasInteractionMode());
    }
  }, [interactionModeProp]);

  useEffect(() => {
    if (!drawSessionActive) {
      setSpacePanning(false);
    }
  }, [drawSessionActive]);

  const selectInteractionMode = useCallback(
    (mode: CanvasInteractionMode) => {
      if (onInteractionModeChange) {
        onInteractionModeChange(mode);
      } else {
        setLocalInteractionMode(mode);
        saveCanvasInteractionMode(mode);
      }
    },
    [onInteractionModeChange]
  );

  const resolvedSampleData = useMemo(
    () =>
      resolvePreviewSampleData(
        template.data?.layers || [],
        template.sample_data
      ),
    [template.data?.layers, template.sample_data]
  );

  const [initialNodes] = useState(() =>
    buildNodes(template, selectedLayerId, selectedLayerIds, resolvedSampleData)
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const hasFitted = useRef(false);

  const handleNodesChange = useCallback(
    (changes: NodeChange[]) => {
      const filtered = changes.filter((c) => c.type !== "select");
      if (filtered.length > 0) {
        onNodesChange(filtered);
      }
    },
    [onNodesChange]
  );

  useEffect(() => {
    if (isDraggingNodesRef.current) return;
    setNodes((prevNodes) => {
      const nextNodes = buildNodes(
        template,
        selectedLayerId,
        selectedLayerIds,
        resolvedSampleData
      );
      return nextNodes.map((n) => {
        const existing = prevNodes.find((p) => p.id === n.id);
        if (existing) {
          if (
            existing.position.x === n.position.x &&
            existing.position.y === n.position.y &&
            existing.width === n.width &&
            existing.height === n.height &&
            existing.selected === n.selected &&
            existing.draggable === n.draggable &&
            existing.zIndex === n.zIndex &&
            existing.data?.selected === n.data?.selected &&
            existing.data?.borderRadius === n.data?.borderRadius &&
            existing.data?.width === n.data?.width &&
            existing.data?.height === n.data?.height &&
            existing.data?.layer === n.data?.layer &&
            existing.data?.sampleData === n.data?.sampleData
          ) {
            return existing;
          }
          return {
            ...existing,
            ...n,
            position: n.position,
            data: n.data,
            selected: n.selected,
            zIndex: n.zIndex,
            width: n.width,
            height: n.height,
            style: n.style,
            measured: { width: n.width, height: n.height },
          };
        }
        return {
          ...n,
          measured: { width: n.width, height: n.height },
        };
      });
    });
  }, [
    template,
    selectedLayerId,
    selectedLayerIds,
    resolvedSampleData,
    setNodes,
  ]);

  useImperativeHandle(
    apiRef,
    () => ({
      fitView: () =>
        fitView({ padding: isMobile ? 0.12 : 0.25, duration: 200, maxZoom: 1 }),
    }),
    [fitView, isMobile]
  );

  const lastFittedDimsRef = useRef<string | null>(null);
  useEffect(() => {
    const dimKey = `${template.id}:${template.width}x${template.height}`;
    if (!hasFitted.current || lastFittedDimsRef.current !== dimKey) {
      hasFitted.current = true;
      lastFittedDimsRef.current = dimKey;
      const timer = setTimeout(() => {
        fitView({ padding: isMobile ? 0.12 : 0.25, duration: 200, maxZoom: 1 });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [fitView, isMobile, template.id, template.width, template.height]);

  const groupSelectionBounds = useMemo<BoundingBox | null>(() => {
    if (selectedLayerIds.length <= 1) return null;
    const set = new Set(selectedLayerIds);
    const layers = template.data.layers.filter((l: Layer) => set.has(l.id));
    if (layers.length <= 1) return null;
    const minX = Math.min(...layers.map((l: Layer) => l.x));
    const minY = Math.min(...layers.map((l: Layer) => l.y));
    const maxX = Math.max(...layers.map((l: Layer) => l.x + l.width));
    const maxY = Math.max(...layers.map((l: Layer) => l.y + l.height));
    return {
      x: minX,
      y: minY,
      width: Math.max(1, maxX - minX),
      height: Math.max(1, maxY - minY),
    };
  }, [selectedLayerIds, template.data.layers]);

  const handlePointerDownCapture = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (
        e.button !== 0 ||
        e.pointerType === "touch" ||
        drawSessionActive ||
        isTouchCanvas ||
        spacePanning
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      if (!target || !containerRef.current) return;
      if (
        target.closest(
          ".react-flow__controls, .react-flow__panel, .react-flow__resize-control, [data-draw-popout='true'], .nodrag"
        )
      ) {
        return;
      }

      const isOverForegroundLayer = Boolean(
        target.closest('[data-layer-id]:not([data-layer-type="background"])')
      );
      const bgLayerEl = target.closest<HTMLElement>(
        '[data-layer-type="background"]'
      );
      const bgLayerId = bgLayerEl?.getAttribute("data-layer-id");
      const isOverSelectedBackground = Boolean(
        bgLayerId &&
          useImageEditorStore.getState().selectedLayerIds.includes(bgLayerId)
      );
      const isMarqueeSurface =
        Boolean(
          target.closest(
            '.react-flow__pane, [data-artboard="true"], [data-layer-type="background"]'
          )
        ) &&
        !isOverForegroundLayer &&
        !isOverSelectedBackground;

      const allowMarquee =
        e.shiftKey || (interactionMode === "select" && isMarqueeSurface);
      if (!allowMarquee) return;

      const startClientX = e.clientX;
      const startClientY = e.clientY;
      const additive = e.shiftKey;
      const baseSelection = additive
        ? [...useImageEditorStore.getState().selectedLayerIds]
        : [];
      let draggingMarquee = false;

      const onPointerMove = (moveEvt: PointerEvent) => {
        const dist = Math.hypot(
          moveEvt.clientX - startClientX,
          moveEvt.clientY - startClientY
        );
        if (!draggingMarquee && dist < 5) return;
        draggingMarquee = true;
        didMarqueeRef.current = true;

        const containerRect = containerRef.current?.getBoundingClientRect();
        if (!containerRect) return;

        const left =
          Math.min(startClientX, moveEvt.clientX) - containerRect.left;
        const top = Math.min(startClientY, moveEvt.clientY) - containerRect.top;
        const width = Math.abs(moveEvt.clientX - startClientX);
        const height = Math.abs(moveEvt.clientY - startClientY);
        setMarqueeRect({ left, top, width, height });

        const p1 = screenToFlowPosition({ x: startClientX, y: startClientY });
        const p2 = screenToFlowPosition({
          x: moveEvt.clientX,
          y: moveEvt.clientY,
        });
        const minX = Math.min(p1.x, p2.x);
        const maxX = Math.max(p1.x, p2.x);
        const minY = Math.min(p1.y, p2.y);
        const maxY = Math.max(p1.y, p2.y);

        const layers = useImageEditorStore.getState().template.data
          .layers as Layer[];
        const hits = computeMarqueeHits(layers, { minX, minY, maxX, maxY });

        const nextSelection = additive
          ? Array.from(new Set([...baseSelection, ...hits]))
          : hits;
        setSelectedLayerIds(nextSelection);
      };

      const onPointerUp = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);
        setMarqueeRect(null);
        if (draggingMarquee) {
          requestAnimationFrame(() => {
            didMarqueeRef.current = false;
          });
        }
      };

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerUp);
    },
    [
      drawSessionActive,
      isTouchCanvas,
      spacePanning,
      interactionMode,
      screenToFlowPosition,
      setSelectedLayerIds,
    ]
  );

  // Two-finger pan & pinch-zoom fallback when a touch starts over a selected layer (.nopan),
  // since ReactFlow's d3-zoom ignores touches inside .nopan elements.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || drawSessionActive) return;

    let pinchStart: {
      startMid: { x: number; y: number };
      startDist: number;
      startVp: { x: number; y: number; zoom: number };
    } | null = null;
    let rafId: number | null = null;
    let pendingVp: { x: number; y: number; zoom: number } | null = null;

    const flushViewport = () => {
      rafId = null;
      if (pendingVp) {
        const vp = pendingVp;
        pendingVp = null;
        setViewport(vp);
      }
    };

    const cancelPendingViewport = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      pendingVp = null;
    };

    const isInNoPanLayer = (target: EventTarget | null) => {
      if (!(target instanceof Element)) return false;
      if (
        target.closest(
          ".react-flow__controls, .react-flow__panel, [data-draw-popout='true']"
        )
      ) {
        return false;
      }
      return Boolean(target.closest(".nopan"));
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length < 2) return;
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      if (!isInNoPanLayer(t1.target) && !isInNoPanLayer(t2.target)) {
        pinchStart = null;
        return;
      }
      const rect = el.getBoundingClientRect();
      const { midX, midY, dist } = getTouchMidpointAndDistance(
        { x: t1.clientX, y: t1.clientY },
        { x: t2.clientX, y: t2.clientY },
        rect
      );
      pinchStart = {
        startMid: { x: midX, y: midY },
        startDist: dist,
        startVp: getViewport(),
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pinchStart || e.touches.length < 2) return;
      e.preventDefault();
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const rect = el.getBoundingClientRect();
      const { midX, midY, dist } = getTouchMidpointAndDistance(
        { x: t1.clientX, y: t1.clientY },
        { x: t2.clientX, y: t2.clientY },
        rect
      );
      const { zoomBounds: zb, translateExtent: ext } = boundsRef.current;
      pendingVp = computeTwoFingerViewport(
        pinchStart.startVp,
        pinchStart.startMid,
        { x: midX, y: midY },
        pinchStart.startDist,
        dist,
        zb.minZoom,
        zb.maxZoom,
        {
          viewportWidth: rect.width,
          viewportHeight: rect.height,
          extent: ext,
        }
      );
      if (rafId === null) {
        rafId = requestAnimationFrame(flushViewport);
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) {
        pinchStart = null;
        cancelPendingViewport();
      }
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("touchend", onTouchEnd);
    el.addEventListener("touchcancel", onTouchEnd);
    return () => {
      cancelPendingViewport();
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("touchend", onTouchEnd);
      el.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [drawSessionActive, getViewport, setViewport]);

  const handleNodeClick = useCallback(
    (e: React.MouseEvent, node: Node) => {
      if (didMarqueeRef.current) return;
      const targetId = node.id === "artboard" ? "canvas" : node.id;
      if (onLayerTap) {
        onLayerTap(targetId);
        return;
      }
      if (node.id === "artboard") {
        setSelectedLayerId("canvas");
        return;
      }

      const layers = useImageEditorStore.getState().template.data
        .layers as Layer[];
      const clickedLayer = layers.find((l) => l.id === node.id);

      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        if (clickedLayer?.group_id && !e.altKey) {
          const groupMemberIds = expandSelectionToGroups(layers, [node.id]);
          const cur = useImageEditorStore.getState().selectedLayerIds;
          const curSet = new Set(cur);
          const allSelected = groupMemberIds.every((id) => curSet.has(id));
          if (allSelected) {
            setSelectedLayerIds(
              cur.filter((id) => !groupMemberIds.includes(id))
            );
          } else {
            setSelectedLayerIds([...cur, ...groupMemberIds]);
          }
        } else {
          toggleLayerSelection(node.id);
        }
      } else if (clickedLayer?.group_id && !e.altKey && e.detail < 2) {
        setSelectedLayerIds(expandSelectionToGroups(layers, [node.id]));
      } else {
        setSelectedLayerId(targetId);
      }
    },
    [onLayerTap, setSelectedLayerId, setSelectedLayerIds, toggleLayerSelection]
  );

  const handlePaneClick = useCallback(() => {
    if (didMarqueeRef.current) return;
    setSelectedLayerId(null);
  }, [setSelectedLayerId]);

  const handleNodeDragStart = useCallback(
    (_e: unknown, node: Node) => {
      if (node.id === "artboard") return;
      isDraggingNodesRef.current = true;
      dragPendingUpdatesRef.current = null;
      beginAction();

      const state = useImageEditorStore.getState();
      const layers = state.template.data.layers as Layer[];
      const draggedLayer = layers.find((l) => l.id === node.id);
      let ids = state.selectedLayerIds;
      if (draggedLayer?.group_id && !ids.includes(node.id)) {
        ids = expandSelectionToGroups(layers, [node.id]);
        setSelectedLayerIds(ids);
      }
      if (ids.length > 1 && ids.includes(node.id)) {
        const selectedSet = new Set(ids);
        const initialPositions = new Map<string, { x: number; y: number }>();
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;
        let anchorStartX = node.position.x;
        let anchorStartY = node.position.y;

        for (const l of layers) {
          if (!selectedSet.has(l.id) || l.locked) continue;
          initialPositions.set(l.id, { x: l.x, y: l.y });
          if (l.id === node.id) {
            anchorStartX = l.x;
            anchorStartY = l.y;
          }
          if (l.x < minX) minX = l.x;
          if (l.y < minY) minY = l.y;
          if (l.x + l.width > maxX) maxX = l.x + l.width;
          if (l.y + l.height > maxY) maxY = l.y + l.height;
        }

        if (initialPositions.size > 1) {
          multiDragRef.current = {
            anchorId: node.id,
            anchorStartX,
            anchorStartY,
            selectedSet,
            initialPositions,
            bounds: {
              x: minX,
              y: minY,
              width: Math.max(1, maxX - minX),
              height: Math.max(1, maxY - minY),
            },
          };
          return;
        }
      }
      multiDragRef.current = null;
    },
    [beginAction, setSelectedLayerIds]
  );

  const handleNodeDrag = useCallback(
    (_e: unknown, node: Node) => {
      if (node.id === "artboard") return;

      const currentTemplate = useImageEditorStore.getState().template;
      const multi = multiDragRef.current;
      const useSmartGuides = settings.imageSnapMode === "smart";
      const useGridSnap = settings.imageSnapMode === "grid";

      if (multi && multi.anchorId === node.id) {
        const rawDx = node.position.x - multi.anchorStartX;
        const rawDy = node.position.y - multi.anchorStartY;
        const snap = computeSnapAdjustment({
          box: {
            x: multi.bounds.x + rawDx,
            y: multi.bounds.y + rawDy,
            width: multi.bounds.width,
            height: multi.bounds.height,
          },
          templateWidth: currentTemplate.width,
          templateHeight: currentTemplate.height,
          layers: currentTemplate.data.layers,
          excludedIds: multi.selectedSet,
          smartGuides: useSmartGuides,
          snapDistance: settings.guideSnapDistance,
          snapToGrid: useGridSnap,
          gridSnapSize: settings.snapDistance,
        });
        const dx = rawDx + snap.adjustX;
        const dy = rawDy + snap.adjustY;
        const updates: Record<string, { x: number; y: number }> = {};
        for (const [id, orig] of multi.initialPositions) {
          updates[id] = {
            x: Math.round(orig.x + dx),
            y: Math.round(orig.y + dy),
          };
        }
        dragPendingUpdatesRef.current = updates;
        setSnapGuidesIfChanged(snap.guides);
        setNodes((prev) =>
          prev.map((p) =>
            updates[p.id] ? { ...p, position: updates[p.id] } : p
          )
        );
        if (groupBoxRef.current) {
          groupBoxRef.current.style.transform = `translate(${
            multi.bounds.x + dx
          }px, ${multi.bounds.y + dy}px)`;
        }
        return;
      }

      const w = node.width || 100;
      const h = node.height || 50;
      const snap = computeSnapAdjustment({
        box: { x: node.position.x, y: node.position.y, width: w, height: h },
        templateWidth: currentTemplate.width,
        templateHeight: currentTemplate.height,
        layers: currentTemplate.data.layers,
        excludedIds: new Set([node.id]),
        smartGuides: useSmartGuides,
        snapDistance: settings.guideSnapDistance,
        snapToGrid: useGridSnap,
        gridSnapSize: settings.snapDistance,
      });

      const snappedX = Math.round(node.position.x + snap.adjustX);
      const snappedY = Math.round(node.position.y + snap.adjustY);
      dragPendingUpdatesRef.current = {
        [node.id]: { x: snappedX, y: snappedY },
      };
      setSnapGuidesIfChanged(snap.guides);
      if (snap.adjustX !== 0 || snap.adjustY !== 0) {
        setNodes((prev) =>
          prev.map((p) =>
            p.id === node.id
              ? { ...p, position: { x: snappedX, y: snappedY } }
              : p
          )
        );
      }
    },
    [
      setSnapGuidesIfChanged,
      setNodes,
      settings.imageSnapMode,
      settings.guideSnapDistance,
      settings.snapDistance,
    ]
  );

  const handleNodeDragStop = useCallback(
    (_e: unknown, node: Node) => {
      if (node.id === "artboard") return;
      isDraggingNodesRef.current = false;
      setSnapGuidesIfChanged([]);
      const pending = dragPendingUpdatesRef.current;
      dragPendingUpdatesRef.current = null;

      if (multiDragRef.current) {
        multiDragRef.current = null;
        if (pending) {
          updateLayersTransient(pending);
        }
        endAction();
        return;
      }

      const finalPos = pending?.[node.id] ?? {
        x: Math.round(node.position.x),
        y: Math.round(node.position.y),
      };
      const currentLayer = useImageEditorStore
        .getState()
        .template.data.layers.find((l: Layer) => l.id === node.id);
      if (
        currentLayer &&
        (finalPos.x !== currentLayer.x || finalPos.y !== currentLayer.y)
      ) {
        updateLayerTransient(node.id, finalPos);
      }
      endAction();
    },
    [
      setSnapGuidesIfChanged,
      updateLayerTransient,
      updateLayersTransient,
      endAction,
    ]
  );

  const handleNodesDelete = useCallback(
    (deleted: Node[]) => {
      const state = useImageEditorStore.getState();
      if (state.selectedLayerIds.length > 1) {
        removeLayers(state.selectedLayerIds);
        return;
      }
      const idsToDelete = deleted
        .map((n) => n.id)
        .filter((id) => id !== "artboard");
      if (idsToDelete.length > 1) {
        removeLayers(idsToDelete);
      } else if (idsToDelete.length === 1) {
        removeLayer(idsToDelete[0]);
      }
      setSelectedLayerId(null);
    },
    [removeLayer, removeLayers, setSelectedLayerId]
  );

  useCanvasKeyboardShortcuts({
    drawSessionActive,
    selectedLayerId,
    selectedLayerIds,
    template,
    setSpacePanning,
    selectInteractionMode,
    setDrawPanning,
    toggleDrawPanning,
    commitDrawSession,
  });

  const effectivePanOnDrag: boolean | number[] = drawSessionActive
    ? spacePanning || drawPanMode
      ? true
      : [1]
    : isTouchCanvas || interactionMode === "pan" || spacePanning
    ? true
    : [1];

  const isSelectButtonActive =
    !drawSessionActive && interactionMode === "select";
  const isHandButtonActive = drawSessionActive
    ? drawPanMode
    : interactionMode === "pan";

  return (
    <ImageContextMenu
      onFitView={() => fitView({ padding: 0.2, duration: 200 })}
    >
      <div
        ref={containerRef}
        onPointerDownCapture={handlePointerDownCapture}
        className={cn(
          "w-full h-full relative flex-1",
          spacePanning ||
            (drawSessionActive ? drawPanMode : interactionMode === "pan")
            ? "cursor-grab active:cursor-grabbing"
            : ""
        )}
      >
        <ReactFlow
          nodes={nodes}
          nodeTypes={nodeTypes}
          onNodesChange={handleNodesChange}
          onNodeClick={handleNodeClick}
          onPaneClick={handlePaneClick}
          onNodeDragStart={handleNodeDragStart}
          onNodeDrag={handleNodeDrag}
          onNodeDragStop={handleNodeDragStop}
          onNodesDelete={handleNodesDelete}
          nodesDraggable={
            !drawSessionActive && interactionMode !== "pan" && !spacePanning
          }
          panOnDrag={effectivePanOnDrag}
          selectionOnDrag={false}
          deleteKeyCode={drawSessionActive ? null : ["Backspace", "Delete"]}
          multiSelectionKeyCode={["Shift", "Meta", "Control"]}
          colorMode={theme === "dark" ? "dark" : "light"}
          defaultViewport={{ x: 60, y: 60, zoom: 0.8 }}
          minZoom={zoomBounds.minZoom}
          maxZoom={zoomBounds.maxZoom}
          translateExtent={translateExtent}
          elevateNodesOnSelect={false}
          zIndexMode="manual"
          fitView
          fitViewOptions={{ padding: isMobile ? 0.12 : 0.25, maxZoom: 1 }}
          className="!bg-background flex-auto w-full h-full"
          proOptions={{ hideAttribution: true }}
        >
          <CanvasOverlays
            templateWidth={template.width}
            templateHeight={template.height}
            snapGuides={snapGuides}
            guideColor={guideColor}
            guideShadow={guideShadow}
            groupSelectionBounds={groupSelectionBounds}
            groupBoxRef={groupBoxRef}
            drawSessionActive={drawSessionActive}
            isDrawPanning={spacePanning || drawPanMode}
            minZoom={zoomBounds.minZoom}
            maxZoom={zoomBounds.maxZoom}
            translateExtent={translateExtent}
          />
          <CanvasControls
            isSelectButtonActive={isSelectButtonActive}
            isHandButtonActive={isHandButtonActive}
            drawSessionActive={drawSessionActive}
            canUndo={canUndo}
            canRedo={canRedo}
            settings={settings}
            onSelectMode={() => {
              if (drawSessionActive) {
                setDrawPanning(false);
                commitDrawSession();
              }
              selectInteractionMode("select");
            }}
            onHandMode={() => {
              if (drawSessionActive) {
                toggleDrawPanning();
                return;
              }
              selectInteractionMode("pan");
            }}
            onUndo={undo}
            onRedo={redo}
            onFitView={() =>
              fitView({
                padding: isMobile ? 0.12 : 0.25,
                duration: 200,
                maxZoom: 1,
              })
            }
          />
        </ReactFlow>
        {marqueeRect && (
          <div
            className="pointer-events-none absolute z-30 border border-primary bg-primary/15 rounded-[2px]"
            style={{
              left: marqueeRect.left,
              top: marqueeRect.top,
              width: marqueeRect.width,
              height: marqueeRect.height,
            }}
          />
        )}
      </div>
    </ImageContextMenu>
  );
}

export default function ImageCanvas(props: ImageCanvasProps) {
  return (
    <ReactFlowProvider>
      <InnerImageCanvas {...props} />
    </ReactFlowProvider>
  );
}
