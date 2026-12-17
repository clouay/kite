import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { NodeProps, NodeResizer } from "@xyflow/react";
import { RotateCwIcon } from "lucide-react";
import { interpolateTemplate } from "@/lib/image/interpolate";
import { useImageEditorStore } from "@/lib/image/state";
import { useEditorSettingsStore } from "@/lib/state/editorSettings";
import { Layer } from "@/lib/types/image.gen";
import { cn } from "@/lib/utils";
import { getLayerDefinition } from "../layers";
import { getCanvasClipPath } from "./canvasUtils";

const EMPTY_LAYERS: Layer[] = [];

export const ArtboardNode = React.memo(function ArtboardNodeImpl({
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

export const LayerNode = React.memo(function LayerNodeImpl({
  id,
  data,
  selected,
  draggable,
  positionAbsoluteX,
  positionAbsoluteY,
}: NodeProps) {
  const initialLayer = data.layer as Layer;
  const sampleData = useMemo(
    () => (data.sampleData as Record<string, unknown>) || {},
    [data.sampleData]
  );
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
  const canvasRadius = useImageEditorStore(
    (s) => s.template.data?.border_radius ?? 0
  );
  const showHoverOutlines = useEditorSettingsStore(
    (s) => s.values.showHoverOutlines
  );
  const selectedCount = useImageEditorStore((s) => s.selectedLayerIds.length);
  const drawTargetLayerId = useImageEditorStore((s) =>
    s.drawSession.active ? s.drawSession.targetLayerId : null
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
    [layer, posX, posY, canvasWidth, canvasHeight, canvasRadius]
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

  const isAspectLocked = layer.type === "shape" && !layer.freeform;
  const keepAspectRatio = isAspectLocked;

  const handleResizeStart = useCallback(() => {
    beginAction();
  }, [beginAction]);

  const handleResize = useCallback(
    (
      _evt: unknown,
      params: { x: number; y: number; width: number; height: number }
    ) => {
      let w = Math.max(10, Math.round(params.width));
      let h = Math.max(10, Math.round(params.height));
      if (isAspectLocked) {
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
    [id, isAspectLocked, updateLayerTransient]
  );

  const handleResizeEnd = useCallback(
    (
      _evt: unknown,
      params: { x: number; y: number; width: number; height: number }
    ) => {
      let w = Math.max(10, Math.round(params.width));
      let h = Math.max(10, Math.round(params.height));
      if (isAspectLocked) {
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
    [id, isAspectLocked, updateLayerTransient, endAction]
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
        selected && selectedCount > 1 && "ring-2 ring-primary/90 shadow-sm",
        !selected &&
          !layer.locked &&
          showHoverOutlines &&
          "hover:ring-1 hover:ring-primary/40"
      )}
      style={{
        width: `${layer.width}px`,
        height: `${layer.height}px`,
        opacity: drawTargetLayerId === id ? 0 : layer.opacity ?? 1,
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

      {selected && selectedCount <= 1 && !layer.locked && (
        <div
          onPointerDown={handleRotatePointerDown}
          className="nodrag nopan touch-none absolute -top-7 [@media(pointer:coarse)]:-top-9 left-1/2 -translate-x-1/2 w-6 h-6 [@media(pointer:coarse)]:w-8 [@media(pointer:coarse)]:h-8 rounded-full bg-background border-2 border-primary shadow-md flex items-center justify-center cursor-grab active:cursor-grabbing z-50 hover:bg-primary hover:text-primary-foreground transition-colors"
          title={`Rotate (${layer.rotation || 0}° — hold Shift to snap 15°)`}
        >
          <RotateCwIcon className="w-3 h-3 [@media(pointer:coarse)]:w-4 [@media(pointer:coarse)]:h-4" />
        </div>
      )}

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

export const nodeTypes = {
  artboard: ArtboardNode,
  layer: LayerNode,
};
