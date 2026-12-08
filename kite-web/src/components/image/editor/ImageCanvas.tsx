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
  NodeProps,
  NodeResizer,
  ReactFlow,
  ReactFlowProvider,
  useNodesState,
  useReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/base.css";
import {
  Undo2Icon,
  Redo2Icon,
  Maximize2Icon,
  RotateCwIcon,
} from "lucide-react";
import { useHookedTheme } from "@/lib/hooks/theme";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { useImageEditorStore } from "@/lib/image/state";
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

function ArtboardNode({
  data,
}: {
  data: {
    width: number;
    height: number;
    borderRadius?: number;
    selected?: boolean;
    snapGuides?: SnapGuide[];
  };
}) {
  const guides = data.snapGuides || [];
  const r = data.borderRadius || 0;
  return (
    <div
      className={cn(
        "relative shadow-2xl overflow-hidden pointer-events-auto cursor-pointer select-none transition-all",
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

      {/* Canva Magnetic Alignment & Snap Guide Lines */}
      {guides.map((g, i) =>
        g.orientation === "vertical" ? (
          <div
            key={`v-${i}-${g.position}`}
            className="absolute top-0 bottom-0 z-50 pointer-events-none"
            style={{
              left: `${g.position}px`,
              width: "1px",
              backgroundColor: "#ec4899",
              boxShadow: "0 0 6px #ec4899",
            }}
          />
        ) : (
          <div
            key={`h-${i}-${g.position}`}
            className="absolute left-0 right-0 z-50 pointer-events-none"
            style={{
              top: `${g.position}px`,
              height: "1px",
              backgroundColor: "#ec4899",
              boxShadow: "0 0 6px #ec4899",
            }}
          />
        )
      )}
    </div>
  );
}

function LayerNode({ id, data, selected }: NodeProps) {
  const initialLayer = data.layer as Layer;
  const sampleData = (data.sampleData as Record<string, any>) || {};
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const updateLayer = useImageEditorStore((s) => s.updateLayer);
  const updateLayerTransient = useImageEditorStore(
    (s) => s.updateLayerTransient
  );
  const layers = useImageEditorStore((s) => s.template.data?.layers);
  const layer = (layers?.find((l: Layer) => l.id === id) ||
    initialLayer) as Layer;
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
  const showHoverOutlines = useImageEditorStore(
    (s) => s.editorPreferences.showHoverOutlines
  );
  const isHighlighted = useImageEditorStore((s) => s.highlightedLayerId === id);
  const layerDef = getLayerDefinition(layer.type);
  const CanvasComponent = layerDef?.CanvasComponent;

  const canvasClipPath = useMemo(
    () => getCanvasClipPath(layer, canvasWidth, canvasHeight, canvasRadius),
    [layer, canvasWidth, canvasHeight, canvasRadius]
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
      const context = { ...(sampleData || {}), _layers: layers || [] };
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
    [sampleData, layers]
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
      onDoubleClick={(e) => {
        if (layer.type === "text" && !layer.locked) {
          e.stopPropagation();
          setDraftText(layer.content || "");
          setIsEditingText(true);
        }
      }}
      className={cn(
        "relative select-none",
        layer.locked ? "cursor-not-allowed pointer-events-none" : "cursor-move",
        selected &&
          "ring-2 ring-primary ring-offset-1 ring-offset-background/50 shadow-sm",
        !selected &&
          !layer.locked &&
          showHoverOutlines &&
          "hover:ring-1 hover:ring-primary/40"
      )}
      style={{
        width: `${layer.width}px`,
        height: `${layer.height}px`,
        opacity: layer.opacity ?? 1,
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
          isVisible={selected}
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
      {selected && !layer.locked && (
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
              layers={layers || []}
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
}

const nodeTypes = {
  artboard: ArtboardNode,
  layer: LayerNode,
};

function buildNodes(
  template: any,
  selectedLayerId: string | null,
  snapGuides: SnapGuide[] = []
): Node[] {
  const sampleData = template.sample_data || {};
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
      snapGuides,
    },
    draggable: false,
    selectable: true,
    deletable: false,
    zIndex: 0,
  };

  const layerNodes: Node[] = template.data.layers
    .filter((l: Layer) => l.visible !== false)
    .map((layer: Layer, index: number) => ({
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
      selected: selectedLayerId === layer.id,
      draggable: !layer.locked,
      selectable: !layer.locked,
      deletable: true,
      zIndex: index + 10,
      data: {
        layer,
        sampleData,
      },
    }));

  return [artboardNode, ...layerNodes];
}

export interface ImageCanvasApi {
  fitView: () => void;
}

interface ImageCanvasProps {
  apiRef?: React.RefObject<ImageCanvasApi | null>;
  onLayerTap?: (id: string) => void;
}

function InnerImageCanvas({ apiRef, onLayerTap }: ImageCanvasProps) {
  const { theme } = useHookedTheme();
  const isMobile = useIsMobile();
  const { fitView } = useReactFlow();
  const undo = useImageEditorStore((s) => s.undo);
  const redo = useImageEditorStore((s) => s.redo);
  const canUndo = useImageEditorStore((s) => s.canUndo());
  const canRedo = useImageEditorStore((s) => s.canRedo());
  const selectedLayerId = useImageEditorStore((s) => s.selectedLayerId);
  const setSelectedLayerId = useImageEditorStore((s) => s.setSelectedLayerId);
  const removeLayer = useImageEditorStore((s) => s.removeLayer);
  const duplicateLayer = useImageEditorStore((s) => s.duplicateLayer);
  const reorderLayer = useImageEditorStore((s) => s.reorderLayer);
  const updateLayerTransient = useImageEditorStore(
    (s) => s.updateLayerTransient
  );
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const template = useImageEditorStore((s) => s.template);
  const drawSessionActive = useImageEditorStore((s) => s.drawSession.active);

  const editorPreferences = useImageEditorStore((s) => s.editorPreferences);

  const [snapGuides, setSnapGuides] = useState<SnapGuide[]>([]);

  const initialNodes = useMemo(
    () => buildNodes(template, selectedLayerId, snapGuides),
    []
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const hasFitted = React.useRef(false);

  useEffect(() => {
    setNodes((prevNodes) => {
      const nextNodes = buildNodes(template, selectedLayerId, snapGuides);
      return nextNodes.map((n) => {
        const existing = prevNodes.find((p) => p.id === n.id);
        if (existing) {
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
  }, [template, selectedLayerId, snapGuides, setNodes]);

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

  const handleNodeClick = useCallback(
    (_e: React.MouseEvent, node: Node) => {
      const targetId = node.id === "artboard" ? "canvas" : node.id;
      if (onLayerTap) {
        onLayerTap(targetId);
      } else {
        setSelectedLayerId(targetId);
      }
    },
    [onLayerTap, setSelectedLayerId]
  );

  const handlePaneClick = useCallback(() => {
    setSelectedLayerId(null);
  }, [setSelectedLayerId]);

  const handleNodeDragStart = useCallback(
    (_e: any, node: Node) => {
      if (node.id === "artboard") return;
      beginAction();
    },
    [beginAction]
  );

  // Magnetic Alignment & Snap Detection during Drag
  const handleNodeDrag = useCallback(
    (_e: any, node: Node) => {
      if (node.id === "artboard") return;
      const SNAP_THRESHOLD = 6;
      const w = node.width || 100;
      const h = node.height || 50;
      let nextX = node.position.x;
      let nextY = node.position.y;

      const activeGuides: SnapGuide[] = [];

      if (editorPreferences.smartGuides) {
        // Vertical candidate snap lines (X)
        const vCandidates: number[] = [
          0,
          Math.round(template.width / 2),
          template.width,
        ];
        // Horizontal candidate snap lines (Y)
        const hCandidates: number[] = [
          0,
          Math.round(template.height / 2),
          template.height,
        ];

        for (const other of template.data.layers) {
          if (
            other.id === node.id ||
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

        // Check node left, center, right against vertical candidates
        for (const candX of vCandidates) {
          if (Math.abs(nextX - candX) <= SNAP_THRESHOLD) {
            nextX = candX;
            activeGuides.push({ orientation: "vertical", position: candX });
            break;
          }
          if (Math.abs(nextX + w / 2 - candX) <= SNAP_THRESHOLD) {
            nextX = Math.round(candX - w / 2);
            activeGuides.push({ orientation: "vertical", position: candX });
            break;
          }
          if (Math.abs(nextX + w - candX) <= SNAP_THRESHOLD) {
            nextX = candX - w;
            activeGuides.push({ orientation: "vertical", position: candX });
            break;
          }
        }

        // Check node top, middle, bottom against horizontal candidates
        for (const candY of hCandidates) {
          if (Math.abs(nextY - candY) <= SNAP_THRESHOLD) {
            nextY = candY;
            activeGuides.push({ orientation: "horizontal", position: candY });
            break;
          }
          if (Math.abs(nextY + h / 2 - candY) <= SNAP_THRESHOLD) {
            nextY = Math.round(candY - h / 2);
            activeGuides.push({ orientation: "horizontal", position: candY });
            break;
          }
          if (Math.abs(nextY + h - candY) <= SNAP_THRESHOLD) {
            nextY = candY - h;
            activeGuides.push({ orientation: "horizontal", position: candY });
            break;
          }
        }
      }

      if (editorPreferences.snapToGrid) {
        const GRID = 8;
        nextX = Math.round(nextX / GRID) * GRID;
        nextY = Math.round(nextY / GRID) * GRID;
      }

      setSnapGuides(activeGuides);
      updateLayerTransient(node.id, {
        x: Math.round(nextX),
        y: Math.round(nextY),
      });
    },
    [
      template.width,
      template.height,
      template.data.layers,
      updateLayerTransient,
      editorPreferences.smartGuides,
      editorPreferences.snapToGrid,
    ]
  );

  const handleNodeDragStop = useCallback(
    (_e: any, node: Node) => {
      if (node.id === "artboard") return;
      setSnapGuides([]);
      const currentLayer = useImageEditorStore
        .getState()
        .template.data.layers.find((l: Layer) => l.id === node.id);
      updateLayerTransient(node.id, {
        x: currentLayer ? currentLayer.x : Math.round(node.position.x),
        y: currentLayer ? currentLayer.y : Math.round(node.position.y),
      });
      endAction();
    },
    [updateLayerTransient, endAction]
  );

  const handleNodesDelete = useCallback(
    (deleted: Node[]) => {
      for (const n of deleted) {
        if (n.id !== "artboard") {
          removeLayer(n.id);
        }
      }
      setSelectedLayerId(null);
    },
    [removeLayer, setSelectedLayerId]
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
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.tagName === "SELECT")
      ) {
        return;
      }

      if (e.key === "Escape") {
        setSelectedLayerId(null);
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
        if (selectedLayerId) {
          e.preventDefault();
          duplicateLayer(selectedLayerId);
        }
        return;
      }

      // Layer ordering shortcuts: [ and ]
      if ((e.key === "[" || e.key === "]") && selectedLayerId) {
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
        const selectedLayer = template.data.layers.find(
          (l: Layer) => l.id === selectedLayerId
        );
        if (selectedLayer && !selectedLayer.locked) {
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

          updateLayerTransient(selectedLayer.id, {
            x: selectedLayer.x + dx,
            y: selectedLayer.y + dy,
          });

          if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
          nudgeTimerRef.current = setTimeout(() => {
            commitNudge();
          }, 500);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
    };
  }, [
    selectedLayerId,
    template,
    duplicateLayer,
    reorderLayer,
    updateLayerTransient,
    setSelectedLayerId,
    commitNudge,
  ]);

  return (
    <ImageContextMenu
      onFitView={() => fitView({ padding: 0.2, duration: 200 })}
    >
      <div
        data-onboarding="canvas-viewport"
        className="w-full h-full relative flex-1"
      >
        <ReactFlow
          nodes={nodes}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onNodeClick={handleNodeClick}
          onPaneClick={handlePaneClick}
          onNodeDragStart={handleNodeDragStart}
          onNodeDrag={handleNodeDrag}
          onNodeDragStop={handleNodeDragStop}
          onNodesDelete={handleNodesDelete}
          nodesDraggable={!drawSessionActive}
          panOnDrag={!drawSessionActive}
          deleteKeyCode={drawSessionActive ? null : ["Backspace", "Delete"]}
          multiSelectionKeyCode={null}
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
          <Controls
            data-onboarding="canvas-controls"
            showInteractive={false}
            position="bottom-right"
            className="scale-110 !hidden md:!flex"
          >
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
          {editorPreferences.gridStyle !== "none" && (
            <Background
              variant={
                editorPreferences.gridStyle === "lines"
                  ? BackgroundVariant.Lines
                  : editorPreferences.gridStyle === "cross"
                  ? BackgroundVariant.Cross
                  : BackgroundVariant.Dots
              }
              gap={20}
              size={1}
              className="!bg-muted/20"
            />
          )}
        </ReactFlow>
        <ImageDrawOverlay />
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
