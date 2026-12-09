import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Background,
  BackgroundVariant,
  ControlButton,
  Controls,
  Node,
  NodeChange,
  NodeProps,
  NodeResizer,
  ReactFlow,
  ReactFlowProvider,
  ViewportPortal,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/base.css";
import {
  HandIcon,
  MousePointer2Icon,
  Undo2Icon,
  Redo2Icon,
  Maximize2Icon,
  RotateCwIcon,
} from "lucide-react";
import { useHookedTheme } from "@/lib/hooks/theme";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { snapToStep, useEditorSettingsStore } from "@/lib/state/editorSettings";
import { useImageEditorStore } from "@/lib/image/state";
import {
  computeTwoFingerViewport,
  getTouchMidpointAndDistance,
} from "@/lib/image/viewportGesture";
import {
  CanvasInteractionMode,
  loadCanvasInteractionMode,
  saveCanvasInteractionMode,
} from "@/lib/image/interactionMode";
import { Layer } from "@/lib/types/image.gen";
import { ImageTemplate } from "@/lib/types/wire.gen";
import { interpolateTemplate } from "@/lib/image/interpolate";
import ImageContextMenu from "./ImageContextMenu";
import ImageDrawOverlay from "./ImageDrawOverlay";
import { cn } from "@/lib/utils";
import { getLayerDefinition } from "./layers";

export interface SnapGuide {
  orientation: "vertical" | "horizontal";
  position: number;
  label?: string;
}

function getCanvasClipPath(
  layer: Layer,
  canvasWidth: number,
  canvasHeight: number,
  canvasRadius: number = 0
): string | undefined {
  if (layer.type === "background") return undefined;

  const w = layer.width;
  const h = layer.height;
  const x = layer.x;
  const y = layer.y;

  const rot = layer.rotation || 0;
  // If layer is completely outside the canvas bounds
  if (
    !rot &&
    (x + w <= 0 || x >= canvasWidth || y + h <= 0 || y >= canvasHeight)
  ) {
    return "inset(100%)";
  }

  const topInset = -y;
  const rightInset = x + w - canvasWidth;
  const bottomInset = y + h - canvasHeight;
  const leftInset = -x;

  // If unrotated and completely inside with 0 radius, no clipping needed
  if (
    !rot &&
    canvasRadius <= 0 &&
    topInset <= 0 &&
    rightInset <= 0 &&
    bottomInset <= 0 &&
    leftInset <= 0
  ) {
    return undefined;
  }

  // If rotated, check if the bounding circle is fully within canvas with 0 radius
  if (rot && canvasRadius <= 0) {
    const cx = x + w / 2;
    const cy = y + h / 2;
    const r = Math.hypot(w, h) / 2;
    if (
      cx - r >= 0 &&
      cx + r <= canvasWidth &&
      cy - r >= 0 &&
      cy + r <= canvasHeight
    ) {
      return undefined;
    }
  }

  const roundPart =
    canvasRadius > 0 ? ` round ${Math.round(canvasRadius)}px` : "";
  return `inset(${Math.round(topInset)}px ${Math.round(
    rightInset
  )}px ${Math.round(bottomInset)}px ${Math.round(leftInset)}px${roundPart})`;
}

const ArtboardNode = React.memo(function ArtboardNodeImpl({
  data,
}: {
  data: {
    width: number;
    height: number;
    borderRadius?: number;
    selected?: boolean;
  };
}) {
  const r = data.borderRadius || 0;
  return (
    <div
      data-artboard="true"
      className={cn(
        "relative shadow-2xl overflow-hidden pointer-events-auto cursor-pointer select-none transition-shadow",
        data.selected
          ? "ring-2 ring-primary ring-offset-4 ring-offset-background"
          : "ring-1 ring-border/80"
      )}
      style={{
        width: `${data.width}px`,
        height: `${data.height}px`,
        borderRadius: `${r}px`,
        backgroundColor: "#111214",
        backgroundImage: `
          linear-gradient(45deg, #18191c 25%, transparent 25%),
          linear-gradient(-45deg, #18191c 25%, transparent 25%),
          linear-gradient(45deg, transparent 75%, #18191c 75%),
          linear-gradient(-45deg, transparent 75%, #18191c 75%)
        `,
        backgroundSize: "24px 24px",
        backgroundPosition: "0 0, 0 12px, 12px -12px, -12px 0",
      }}
    >
      <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />
    </div>
  );
});

const EMPTY_LAYERS: Layer[] = [];

const LayerNode = React.memo(function LayerNodeImpl({
  id,
  data,
  selected,
  draggable,
  positionAbsoluteX,
  positionAbsoluteY,
}: NodeProps) {
  const initialLayer = data.layer as Layer;
  const sampleData = (data.sampleData as Record<string, any>) || {};
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const updateLayer = useImageEditorStore((s) => s.updateLayer);
  const updateLayerTransient = useImageEditorStore(
    (s) => s.updateLayerTransient
  );
  const layer = (useImageEditorStore((s) =>
    s.template.data?.layers?.find((l: Layer) => l.id === id)
  ) || initialLayer) as Layer;
  const canvasWidth = useImageEditorStore((s) => s.template.width) || 800;
  const canvasHeight = useImageEditorStore((s) => s.template.height) || 360;
  const canvasRadius = useImageEditorStore((s) => {
    const t = s.template;
    return (
      t.data?.border_radius ??
      t.data?.layers?.find((l: Layer) => l.type === "background")
        ?.border_radius ??
      0
    );
  });
  const showHoverOutlines = useEditorSettingsStore(
    (s) => s.values.showHoverOutlines
  );
  const selectedCount = useImageEditorStore((s) => s.selectedLayerIds.length);
  const drawTargetLayerId = useImageEditorStore(
    (s) => (s.drawSession.active ? s.drawSession.targetLayerId : null)
  );
  const isHighlighted = useImageEditorStore((s) => s.highlightedLayerId === id);
  const layerDef = getLayerDefinition(layer.type);
  const CanvasComponent = layerDef?.CanvasComponent;

  const posX = Number.isFinite(positionAbsoluteX) ? positionAbsoluteX : layer.x;
  const posY = Number.isFinite(positionAbsoluteY) ? positionAbsoluteY : layer.y;

  const canvasClipPath = useMemo(
    () =>
      getCanvasClipPath(
        { ...layer, x: posX, y: posY },
        canvasWidth,
        canvasHeight,
        canvasRadius
      ),
    [
      layer.type,
      posX,
      posY,
      layer.width,
      layer.height,
      layer.rotation,
      canvasWidth,
      canvasHeight,
      canvasRadius,
    ]
  );

  const [isEditingText, setIsEditingText] = useState(false);
  const [draftText, setDraftText] = useState(layer.content || "");
  const nodeRef = useRef<HTMLDivElement>(null);
  const [, setPhotoTick] = useState(0);

  useEffect(() => {
    const onPhotoColors = () => setPhotoTick((t) => t + 1);
    window.addEventListener("photo-colors-ready", onPhotoColors);
    return () =>
      window.removeEventListener("photo-colors-ready", onPhotoColors);
  }, []);

  const resolveColor = useCallback(
    (colorVal?: string, defaultVal = ""): string => {
      if (!colorVal) return defaultVal || "#1e1f22";
      const currentLayers =
        useImageEditorStore.getState().template.data?.layers || EMPTY_LAYERS;
      const context = { ...(sampleData || {}), _layers: currentLayers };
      const interpolated = interpolateTemplate(colorVal, context);
      if (interpolated && !interpolated.startsWith("{{")) {
        return interpolated;
      }
      if (defaultVal && !defaultVal.startsWith("{{")) {
        return defaultVal;
      }
      if (
        colorVal.includes(".average") ||
        colorVal.includes(".dominant") ||
        colorVal.includes("photo.")
      ) {
        return colorVal.includes(".dominant") ? "#f26522" : "#e65100";
      }
      return "#1e1f22";
    },
    [sampleData]
  );

  useEffect(() => {
    if (!selected && isEditingText) {
      setIsEditingText(false);
    }
  }, [selected, isEditingText]);

  const isFixedRatioShape =
    layer.type === "shape" &&
    (layer.shape_type === "square" ||
      layer.shape_type === "circle" ||
      layer.shape_type === "star" ||
      layer.shape_type === "hexagon" ||
      layer.shape_type === "diamond");

  const keepAspectRatio = isFixedRatioShape ? !layer.freeform : false;

  const handleResizeStart = useCallback(() => {
    beginAction();
  }, [beginAction]);

  const handleResize = useCallback(
    (
      _evt: any,
      params: { x: number; y: number; width: number; height: number }
    ) => {
      let w = Math.max(10, Math.round(params.width));
      let h = Math.max(10, Math.round(params.height));
      if (isFixedRatioShape && !layer.freeform) {
        const size = Math.max(w, h);
        w = size;
        h = size;
      }
      updateLayerTransient(id, {
        x: Math.round(params.x),
        y: Math.round(params.y),
        width: w,
        height: h,
      });
    },
    [id, isFixedRatioShape, layer.freeform, updateLayerTransient]
  );

  const handleResizeEnd = useCallback(
    (
      _evt: any,
      params: { x: number; y: number; width: number; height: number }
    ) => {
      let w = Math.max(10, Math.round(params.width));
      let h = Math.max(10, Math.round(params.height));
      if (isFixedRatioShape && !layer.freeform) {
        const size = Math.max(w, h);
        w = size;
        h = size;
      }
      updateLayerTransient(id, {
        x: Math.round(params.x),
        y: Math.round(params.y),
        width: w,
        height: h,
      });
      endAction();
    },
    [id, isFixedRatioShape, layer.freeform, updateLayerTransient, endAction]
  );

  const handleRotatePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      if (!nodeRef.current) return;
      beginAction();
      const rect = nodeRef.current.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const onPointerMove = (moveEvt: PointerEvent) => {
        const dx = moveEvt.clientX - centerX;
        const dy = moveEvt.clientY - centerY;
        let deg = Math.round((Math.atan2(dy, dx) * 180) / Math.PI + 90);
        if (deg < 0) deg += 360;
        if (moveEvt.shiftKey) {
          deg = Math.round(deg / 15) * 15;
        }
        updateLayerTransient(id, { rotation: deg % 360 });
      };

      const onPointerUp = () => {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("pointerup", onPointerUp);
        window.removeEventListener("pointercancel", onPointerUp);
        endAction();
      };

      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", onPointerUp);
      window.addEventListener("pointercancel", onPointerUp);
    },
    [id, beginAction, updateLayerTransient, endAction]
  );

  return (
    <div
      ref={nodeRef}
      data-layer-id={id}
      data-layer-type={layer.type}
      onDoubleClick={(e) => {
        if (layer.type === "text" && !layer.locked) {
          e.stopPropagation();
          setDraftText(layer.content || "");
          setIsEditingText(true);
        }
      }}
      className={cn(
        "relative select-none",
        layer.locked
          ? "cursor-not-allowed pointer-events-none"
          : draggable
          ? "cursor-move"
          : "cursor-pointer",
        selected &&
          selectedCount <= 1 &&
          "ring-2 ring-primary ring-offset-1 ring-offset-background/50 shadow-sm",
        selected &&
          selectedCount > 1 &&
          "ring-2 ring-primary/90 shadow-sm",
        !selected &&
          !layer.locked &&
          showHoverOutlines &&
          "hover:ring-1 hover:ring-primary/40"
      )}
      style={{
        width: `${layer.width}px`,
        height: `${layer.height}px`,
        opacity:
          drawTargetLayerId === id ? 0 : (layer.opacity ?? 1),
      }}
    >
      {isHighlighted && (
        <>
          <div className="pointer-events-none absolute -inset-1 z-50 rounded-md ring-2 ring-sky-400 shadow-[0_0_0_4px_rgba(56,189,248,0.28),0_0_20px_rgba(56,189,248,0.45)] animate-pulse motion-reduce:animate-none" />
          <div className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 z-50 whitespace-nowrap rounded-full bg-sky-500 px-2 py-0.5 text-[11px] font-medium text-white shadow-md">
            {layer.name || "Image"}
          </div>
        </>
      )}

      {!layer.locked && (
        <NodeResizer
          isVisible={selected && selectedCount <= 1}
          minWidth={20}
          minHeight={10}
          keepAspectRatio={keepAspectRatio}
          onResizeStart={handleResizeStart}
          onResize={handleResize}
          onResizeEnd={handleResizeEnd}
          lineClassName="!border-primary !border-[1.5px]"
          handleClassName="!w-2.5 !h-2.5 [@media(pointer:coarse)]:!w-4 [@media(pointer:coarse)]:!h-4 !bg-primary !border-2 !border-background !rounded-full shadow-md"
        />
      )}

      {/* Canva Rotation Handle */}
      {selected && selectedCount <= 1 && !layer.locked && (
        <div
          onPointerDown={handleRotatePointerDown}
          className="nodrag nopan touch-none absolute -top-7 [@media(pointer:coarse)]:-top-9 left-1/2 -translate-x-1/2 w-6 h-6 [@media(pointer:coarse)]:w-8 [@media(pointer:coarse)]:h-8 rounded-full bg-background border-2 border-primary shadow-md flex items-center justify-center cursor-grab active:cursor-grabbing z-50 hover:bg-primary hover:text-primary-foreground transition-colors"
          title={`Rotate (${layer.rotation || 0}° — hold Shift to snap 15°)`}
        >
          <RotateCwIcon className="w-3 h-3 [@media(pointer:coarse)]:w-4 [@media(pointer:coarse)]:h-4" />
        </div>
      )}

      {/* Canvas-Clipped Content Wrapper (Trims overflowing content to canvas boundary) */}
      <div
        className="w-full h-full relative"
        style={{
          clipPath: canvasClipPath,
        }}
      >
        <div
          className="w-full h-full relative"
          style={{
            transform: layer.rotation
              ? `rotate(${layer.rotation}deg)`
              : undefined,
            transformOrigin: "center center",
          }}
        >
          {CanvasComponent && (
            <CanvasComponent
              layer={layer}
              sampleData={sampleData}
              layers={EMPTY_LAYERS}
              canvasRadius={canvasRadius}
              resolveColor={resolveColor}
              isEditingText={isEditingText}
              setIsEditingText={setIsEditingText}
              draftText={draftText}
              setDraftText={setDraftText}
              onUpdateLayer={updateLayer}
            />
          )}
        </div>
      </div>
    </div>
  );
});

const nodeTypes = {
  artboard: ArtboardNode,
  layer: LayerNode,
};

interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

function computeSnapAdjustment({
  box,
  templateWidth,
  templateHeight,
  layers,
  excludedIds,
  smartGuides,
  snapDistance,
  snapToGrid,
  gridSnapSize,
}: {
  box: BoundingBox;
  templateWidth: number;
  templateHeight: number;
  layers: Layer[];
  excludedIds: Set<string>;
  smartGuides: boolean;
  snapDistance: number;
  snapToGrid: boolean;
  gridSnapSize: number;
}): { adjustX: number; adjustY: number; guides: SnapGuide[] } {
  let targetX = box.x;
  let targetY = box.y;
  const w = box.width || 100;
  const h = box.height || 50;
  const threshold = Math.max(1, Math.min(32, snapDistance || 6));
  const guides: SnapGuide[] = [];

  if (smartGuides) {
    const vCandidates: number[] = [
      0,
      Math.round(templateWidth / 2),
      templateWidth,
    ];
    const hCandidates: number[] = [
      0,
      Math.round(templateHeight / 2),
      templateHeight,
    ];

    for (const other of layers) {
      if (
        excludedIds.has(other.id) ||
        other.visible === false ||
        other.type === "background"
      ) {
        continue;
      }
      vCandidates.push(
        other.x,
        Math.round(other.x + other.width / 2),
        other.x + other.width
      );
      hCandidates.push(
        other.y,
        Math.round(other.y + other.height / 2),
        other.y + other.height
      );
    }

    for (const candX of vCandidates) {
      if (Math.abs(targetX - candX) <= threshold) {
        targetX = candX;
        guides.push({ orientation: "vertical", position: candX });
        break;
      }
      if (Math.abs(targetX + w / 2 - candX) <= threshold) {
        targetX = Math.round(candX - w / 2);
        guides.push({ orientation: "vertical", position: candX });
        break;
      }
      if (Math.abs(targetX + w - candX) <= threshold) {
        targetX = candX - w;
        guides.push({ orientation: "vertical", position: candX });
        break;
      }
    }

    for (const candY of hCandidates) {
      if (Math.abs(targetY - candY) <= threshold) {
        targetY = candY;
        guides.push({ orientation: "horizontal", position: candY });
        break;
      }
      if (Math.abs(targetY + h / 2 - candY) <= threshold) {
        targetY = Math.round(candY - h / 2);
        guides.push({ orientation: "horizontal", position: candY });
        break;
      }
      if (Math.abs(targetY + h - candY) <= threshold) {
        targetY = candY - h;
        guides.push({ orientation: "horizontal", position: candY });
        break;
      }
    }
  }

  if (snapToGrid) {
    const gridStep = Math.max(1, gridSnapSize || 18);
    targetX = snapToStep(targetX, gridStep);
    targetY = snapToStep(targetY, gridStep);
  }

  return {
    adjustX: targetX - box.x,
    adjustY: targetY - box.y,
    guides,
  };
}

function buildNodes(
  template: any,
  selectedLayerId: string | null,
  selectedLayerIds: string[],
  isTouchCanvas = false
): Node[] {
  const sampleData = template.sample_data || {};
  const selectedSet = new Set(selectedLayerIds);
  const canvasRadius =
    template.data?.border_radius ??
    template.data?.layers?.find((l: Layer) => l.type === "background")
      ?.border_radius ??
    0;

  const artboardNode: Node = {
    id: "artboard",
    type: "artboard",
    position: { x: 0, y: 0 },
    width: template.width,
    height: template.height,
    style: {
      width: `${template.width}px`,
      height: `${template.height}px`,
      borderRadius: `${canvasRadius}px`,
    },
    data: {
      width: template.width,
      height: template.height,
      borderRadius: canvasRadius,
      selected: selectedLayerId === "canvas",
    },
    draggable: false,
    selectable: false,
    deletable: false,
    zIndex: 0,
  };

  const layerNodes: Node[] = template.data.layers
    .filter((l: Layer) => l.visible !== false)
    .map((layer: Layer, index: number) => {
      const isSelected =
        selectedSet.has(layer.id) || selectedLayerId === layer.id;
      return {
        id: layer.id,
        type: "layer",
        position: { x: layer.x, y: layer.y },
        width: layer.width,
        height: layer.height,
        style: {
          width: `${layer.width}px`,
          height: `${layer.height}px`,
          zIndex: index + 10,
        },
        selected: isSelected,
        draggable:
          !layer.locked &&
          layer.type !== "background" &&
          (!isTouchCanvas || isSelected),
        selectable: !layer.locked,
        deletable: true,
        zIndex: index + 10,
        data: {
          layer,
          sampleData,
        },
      };
    });

  return [artboardNode, ...layerNodes];
}

export interface ImageCanvasApi {
  fitView: () => void;
}

interface ImageCanvasProps {
  apiRef?: React.RefObject<ImageCanvasApi | null>;
  onLayerTap?: (id: string) => void;
}

interface MultiDragSnapshot {
  anchorId: string;
  anchorStartX: number;
  anchorStartY: number;
  selectedSet: Set<string>;
  initialPositions: Map<string, { x: number; y: number }>;
  bounds: BoundingBox;
}

interface MarqueeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function InnerImageCanvas({ apiRef, onLayerTap }: ImageCanvasProps) {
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
  const selectAllLayers = useImageEditorStore((s) => s.selectAllLayers);
  const removeLayer = useImageEditorStore((s) => s.removeLayer);
  const removeLayers = useImageEditorStore((s) => s.removeLayers);
  const duplicateLayer = useImageEditorStore((s) => s.duplicateLayer);
  const duplicateLayers = useImageEditorStore((s) => s.duplicateLayers);
  const reorderLayer = useImageEditorStore((s) => s.reorderLayer);
  const updateLayerTransient = useImageEditorStore(
    (s) => s.updateLayerTransient
  );
  const updateLayersTransient = useImageEditorStore(
    (s) => s.updateLayersTransient
  );
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const template = useImageEditorStore((s) => s.template);
  const drawSessionActive = useImageEditorStore((s) => s.drawSession.active);
  const drawPanMode = useImageEditorStore((s) => s.drawSession.isPanning);
  const setDrawPanning = useImageEditorStore((s) => s.setDrawPanning);
  const toggleDrawPanning = useImageEditorStore((s) => s.toggleDrawPanning);
  const commitDrawSession = useImageEditorStore((s) => s.commitDrawSession);

  const settings = useEditorSettingsStore((s) => s.values);

  const [interactionMode, setInteractionMode] =
    useState<CanvasInteractionMode>("select");
  const [spacePanning, setSpacePanning] = useState(false);
  const [marqueeRect, setMarqueeRect] = useState<MarqueeRect | null>(null);
  const didMarqueeRef = useRef(false);
  const multiDragRef = useRef<MultiDragSnapshot | null>(null);
  const isDraggingNodesRef = useRef(false);
  const dragPendingUpdatesRef = useRef<
    Record<string, { x: number; y: number }> | null
  >(null);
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
    setInteractionMode(loadCanvasInteractionMode());
  }, []);

  useEffect(() => {
    if (!drawSessionActive) {
      setSpacePanning(false);
    }
  }, [drawSessionActive]);

  const selectInteractionMode = useCallback((mode: CanvasInteractionMode) => {
    setInteractionMode(mode);
    saveCanvasInteractionMode(mode);
  }, []);

  const initialNodes = useMemo(
    () =>
      buildNodes(
        template,
        selectedLayerId,
        selectedLayerIds,
        isTouchCanvas
      ),
    []
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const hasFitted = React.useRef(false);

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
        isTouchCanvas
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
    isTouchCanvas,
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
      const isMarqueeSurface =
        Boolean(
          target.closest(
            '.react-flow__pane, [data-artboard="true"], [data-layer-type="background"]'
          )
        ) && !isOverForegroundLayer;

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

        const left = Math.min(startClientX, moveEvt.clientX) - containerRect.left;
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
        const hits: string[] = [];
        for (const l of layers) {
          if (l.visible === false || l.locked || l.type === "background") {
            continue;
          }
          const overlaps =
            l.x <= maxX &&
            l.x + l.width >= minX &&
            l.y <= maxY &&
            l.y + l.height >= minY;
          if (overlaps) {
            hits.push(l.id);
          }
        }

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
      pendingVp = computeTwoFingerViewport(
        pinchStart.startVp,
        pinchStart.startMid,
        { x: midX, y: midY },
        pinchStart.startDist,
        dist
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
      if ((e.shiftKey || e.ctrlKey || e.metaKey) && node.id !== "artboard") {
        toggleLayerSelection(node.id);
      } else {
        setSelectedLayerId(targetId);
      }
    },
    [onLayerTap, setSelectedLayerId, toggleLayerSelection]
  );

  const handlePaneClick = useCallback(() => {
    if (didMarqueeRef.current) return;
    setSelectedLayerId(null);
  }, [setSelectedLayerId]);

  const handleNodeDragStart = useCallback(
    (_e: any, node: Node) => {
      if (node.id === "artboard") return;
      isDraggingNodesRef.current = true;
      dragPendingUpdatesRef.current = null;
      beginAction();

      const state = useImageEditorStore.getState();
      const ids = state.selectedLayerIds;
      if (ids.length > 1 && ids.includes(node.id)) {
        const selectedSet = new Set(ids);
        const layers = state.template.data.layers as Layer[];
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
    [beginAction]
  );

  // Magnetic Alignment & Snap Detection during Drag (kept in local ReactFlow/refs — no per-pixel Zustand writes)
  const handleNodeDrag = useCallback(
    (_e: any, node: Node) => {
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
          prev.map((p) => (updates[p.id] ? { ...p, position: updates[p.id] } : p))
        );
        if (groupBoxRef.current) {
          groupBoxRef.current.style.transform = `translate(${multi.bounds.x + dx}px, ${multi.bounds.y + dy}px)`;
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
    (_e: any, node: Node) => {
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

  const nudgeSnapshotRef = React.useRef<ImageTemplate | null>(null);
  const nudgeTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  const commitNudge = useCallback(() => {
    if (nudgeTimerRef.current) {
      clearTimeout(nudgeTimerRef.current);
      nudgeTimerRef.current = null;
    }
    if (nudgeSnapshotRef.current) {
      const snap = nudgeSnapshotRef.current;
      nudgeSnapshotRef.current = null;
      const current = useImageEditorStore.getState().template;
      if (JSON.stringify(snap) !== JSON.stringify(current)) {
        useImageEditorStore.setState((state) => ({
          hasUnsavedChanges: true,
          history: {
            past: [...state.history.past.slice(-50), snap],
            future: [],
          },
        }));
      }
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.tagName === "SELECT" ||
          activeEl.isContentEditable)
      ) {
        return;
      }

      if (e.code === "Space") {
        if (drawSessionActive) {
          e.preventDefault();
        }
        if (!e.repeat) {
          setSpacePanning(true);
        }
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (lower === "v") {
          if (drawSessionActive) {
            e.preventDefault();
            setDrawPanning(false);
            commitDrawSession();
          }
          selectInteractionMode("select");
          return;
        }
        if (lower === "h") {
          if (drawSessionActive) {
            e.preventDefault();
            toggleDrawPanning();
            return;
          }
          selectInteractionMode("pan");
          return;
        }
      }

      if (drawSessionActive) return;

      if (e.key === "Escape") {
        setSelectedLayerId(null);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
        e.preventDefault();
        selectAllLayers();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        commitNudge();
        if (e.shiftKey) {
          if (useImageEditorStore.getState().canRedo()) {
            useImageEditorStore.getState().redo();
          }
        } else {
          if (useImageEditorStore.getState().canUndo()) {
            useImageEditorStore.getState().undo();
          }
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        commitNudge();
        if (useImageEditorStore.getState().canRedo()) {
          useImageEditorStore.getState().redo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        if (selectedLayerIds.length > 1) {
          e.preventDefault();
          duplicateLayers(selectedLayerIds);
        } else if (selectedLayerId && selectedLayerId !== "canvas") {
          e.preventDefault();
          duplicateLayer(selectedLayerId);
        }
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedLayerIds.length > 1) {
          e.preventDefault();
          removeLayers(selectedLayerIds);
          return;
        }
      }

      // Layer ordering shortcuts: [ and ]
      if (
        (e.key === "[" || e.key === "]") &&
        selectedLayerIds.length <= 1 &&
        selectedLayerId
      ) {
        const idx = template.data.layers.findIndex(
          (l: Layer) => l.id === selectedLayerId
        );
        if (idx !== -1) {
          e.preventDefault();
          if (e.key === "[" && idx > 0) {
            reorderLayer(selectedLayerId, idx - 1);
          } else if (e.key === "]" && idx < template.data.layers.length - 1) {
            reorderLayer(selectedLayerId, idx + 1);
          }
        }
        return;
      }

      if (
        e.key === "ArrowUp" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight"
      ) {
        const targetIds =
          selectedLayerIds.length > 0
            ? selectedLayerIds
            : selectedLayerId && selectedLayerId !== "canvas"
            ? [selectedLayerId]
            : [];
        const targetSet = new Set(targetIds);
        const movable = template.data.layers.filter(
          (l: Layer) => targetSet.has(l.id) && !l.locked
        );
        if (movable.length > 0) {
          e.preventDefault();
          if (!nudgeSnapshotRef.current) {
            nudgeSnapshotRef.current = JSON.parse(JSON.stringify(template));
          }
          const step = e.shiftKey ? 10 : 1;
          let dx = 0;
          let dy = 0;
          if (e.key === "ArrowUp") dy = -step;
          if (e.key === "ArrowDown") dy = step;
          if (e.key === "ArrowLeft") dx = -step;
          if (e.key === "ArrowRight") dx = step;

          const updates: Record<string, Partial<Layer>> = {};
          for (const l of movable) {
            updates[l.id] = { x: l.x + dx, y: l.y + dy };
          }
          updateLayersTransient(updates);

          if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
          nudgeTimerRef.current = setTimeout(() => {
            commitNudge();
          }, 500);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setSpacePanning(false);
      }
    };

    const handleBlur = () => setSpacePanning(false);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
    };
  }, [
    drawSessionActive,
    selectedLayerId,
    selectedLayerIds,
    template,
    duplicateLayer,
    duplicateLayers,
    removeLayers,
    reorderLayer,
    updateLayersTransient,
    setSelectedLayerId,
    selectAllLayers,
    commitNudge,
    selectInteractionMode,
    setDrawPanning,
    toggleDrawPanning,
    commitDrawSession,
  ]);

  const effectivePanOnDrag: boolean | number[] = drawSessionActive
    ? spacePanning || drawPanMode
      ? true
      : [1]
    : isTouchCanvas || interactionMode === "pan" || spacePanning
    ? true
    : [1];

  const isSelectButtonActive = !drawSessionActive && interactionMode === "select";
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
        data-onboarding="canvas-viewport"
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
          minZoom={0.1}
          maxZoom={3}
          elevateNodesOnSelect={false}
          zIndexMode="manual"
          fitView
          fitViewOptions={{ padding: isMobile ? 0.12 : 0.25, maxZoom: 1 }}
          className="!bg-background flex-auto w-full h-full"
          proOptions={{ hideAttribution: true }}
        >
          {snapGuides.length > 0 && (
            <ViewportPortal>
              <div
                className="pointer-events-none overflow-hidden"
                style={{
                  position: "absolute",
                  left: 0,
                  top: 0,
                  width: `${template.width}px`,
                  height: `${template.height}px`,
                  zIndex: 9998,
                }}
              >
                {snapGuides.map((g, i) =>
                  g.orientation === "vertical" ? (
                    <div
                      key={`v-${i}-${g.position}`}
                      className="absolute top-0 bottom-0 pointer-events-none"
                      style={{
                        left: `${g.position}px`,
                        width: "1px",
                        backgroundColor: guideColor,
                        boxShadow: guideShadow,
                      }}
                    />
                  ) : (
                    <div
                      key={`h-${i}-${g.position}`}
                      className="absolute left-0 right-0 pointer-events-none"
                      style={{
                        top: `${g.position}px`,
                        height: "1px",
                        backgroundColor: guideColor,
                        boxShadow: guideShadow,
                      }}
                    />
                  )
                )}
              </div>
            </ViewportPortal>
          )}
          {groupSelectionBounds && (
            <ViewportPortal>
              <div
                ref={groupBoxRef}
                className="pointer-events-none border-2 border-dashed border-primary bg-primary/5 rounded-[2px]"
                style={{
                  position: "absolute",
                  transform: `translate(${groupSelectionBounds.x}px, ${groupSelectionBounds.y}px)`,
                  width: `${groupSelectionBounds.width}px`,
                  height: `${groupSelectionBounds.height}px`,
                  zIndex: 9999,
                }}
              />
            </ViewportPortal>
          )}
          {drawSessionActive && (
            <ImageDrawOverlay isPanning={spacePanning || drawPanMode} />
          )}
          <Controls
            data-onboarding="canvas-controls"
            showInteractive={false}
            position="bottom-right"
            className="scale-110 !hidden md:!flex !z-50"
          >
            <ControlButton
              aria-pressed={isSelectButtonActive}
              onClick={() => {
                if (drawSessionActive) {
                  setDrawPanning(false);
                  commitDrawSession();
                }
                selectInteractionMode("select");
              }}
              title="Select & Marquee (V)"
              className={
                isSelectButtonActive
                  ? "!bg-foreground/15 !text-foreground"
                  : "!text-muted-foreground hover:!text-foreground"
              }
            >
              <MousePointer2Icon className="size-4 !fill-none" />
            </ControlButton>
            <ControlButton
              aria-pressed={isHandButtonActive}
              onClick={() => {
                if (drawSessionActive) {
                  toggleDrawPanning();
                  return;
                }
                selectInteractionMode("pan");
              }}
              title="Hand / Pan (H or hold Space)"
              className={
                isHandButtonActive
                  ? "!bg-foreground/15 !text-foreground"
                  : "!text-muted-foreground hover:!text-foreground"
              }
            >
              <HandIcon className="size-4 !fill-none" />
            </ControlButton>
            <ControlButton onClick={undo} disabled={!canUndo} title="Undo">
              <Undo2Icon className="size-5 !fill-none" />
            </ControlButton>
            <ControlButton onClick={redo} disabled={!canRedo} title="Redo">
              <Redo2Icon className="size-5 !fill-none" />
            </ControlButton>
            <ControlButton
              onClick={() =>
                fitView({
                  padding: isMobile ? 0.12 : 0.25,
                  duration: 200,
                  maxZoom: 1,
                })
              }
              title="Fit View"
            >
              <Maximize2Icon className="size-5 !fill-none" />
            </ControlButton>
          </Controls>
          {settings.gridVariant !== "none" && (
            <Background
              variant={
                settings.gridVariant === "lines"
                  ? BackgroundVariant.Lines
                  : settings.gridVariant === "cross"
                  ? BackgroundVariant.Cross
                  : BackgroundVariant.Dots
              }
              gap={
                settings.imageSnapMode === "grid" && settings.matchGridToSnap
                  ? settings.snapDistance
                  : settings.gridVariant === "cross"
                  ? 24
                  : 20
              }
              size={settings.gridVariant === "cross" ? 6 : 1}
              lineWidth={1}
              patternClassName={
                settings.gridVariant === "lines"
                  ? "!stroke-muted-foreground/15"
                  : settings.gridVariant === "cross"
                  ? "!stroke-muted-foreground/22"
                  : undefined
              }
              className="!bg-muted/20"
            />
          )}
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
