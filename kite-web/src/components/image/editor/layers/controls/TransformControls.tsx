import React from "react";
import {
  AlignCenterHorizontalIcon,
  AlignCenterVerticalIcon,
  AlignEndHorizontalIcon,
  AlignEndVerticalIcon,
  AlignStartHorizontalIcon,
  AlignStartVerticalIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { useImageEditorStore } from "@/lib/image/state";
import { Layer } from "@/lib/types/image.gen";

export function TransformControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const canvasWidth = useImageEditorStore((s) => s.template.width);
  const canvasHeight = useImageEditorStore((s) => s.template.height);
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const isLocked = Boolean(layer.locked);
  const lockAspect = layer.type === "shape" && !layer.freeform;
  const normalizedRotation =
    ((Math.round(layer.rotation || 0) % 360) + 360) % 360;

  return (
    <div className="space-y-3">
      {layer.type !== "background" && (
        <div className="space-y-1.5">
          <Label className="text-xs font-medium text-foreground">
            Align to Canvas
          </Label>
          <div className="grid grid-cols-6 gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-0"
              title="Align Left"
              disabled={isLocked}
              onClick={() => onUpdate({ x: 0 })}
            >
              <AlignStartVerticalIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-0"
              title="Align Center Horizontally"
              disabled={isLocked}
              onClick={() =>
                onUpdate({ x: Math.round((canvasWidth - layer.width) / 2) })
              }
            >
              <AlignCenterVerticalIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-0"
              title="Align Right"
              disabled={isLocked}
              onClick={() =>
                onUpdate({ x: Math.round(canvasWidth - layer.width) })
              }
            >
              <AlignEndVerticalIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-0"
              title="Align Top"
              disabled={isLocked}
              onClick={() => onUpdate({ y: 0 })}
            >
              <AlignStartHorizontalIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-0"
              title="Align Center Vertically"
              disabled={isLocked}
              onClick={() =>
                onUpdate({ y: Math.round((canvasHeight - layer.height) / 2) })
              }
            >
              <AlignCenterHorizontalIcon className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 px-0"
              title="Align Bottom"
              disabled={isLocked}
              onClick={() =>
                onUpdate({ y: Math.round(canvasHeight - layer.height) })
              }
            >
              <AlignEndHorizontalIcon className="h-3.5 w-3.5" />
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              disabled={isLocked}
              onClick={() =>
                onUpdate({
                  x: Math.round((canvasWidth - layer.width) / 2),
                  y: Math.round((canvasHeight - layer.height) / 2),
                })
              }
            >
              Center
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              disabled={isLocked || lockAspect}
              onClick={() => onUpdate({ x: 0, width: canvasWidth })}
            >
              Fit Width
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-7 text-xs"
              disabled={isLocked || lockAspect}
              onClick={() => onUpdate({ y: 0, height: canvasHeight })}
            >
              Fit Height
            </Button>
          </div>
        </div>
      )}

      <Label className="text-xs font-medium text-foreground block">
        Transform &amp; Dimensions
      </Label>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">X (px)</Label>
          <NumberInput
            disabled={isLocked}
            value={layer.x}
            onChange={(val) => onUpdate({ x: val })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Y (px)</Label>
          <NumberInput
            disabled={isLocked}
            value={layer.y}
            onChange={(val) => onUpdate({ y: val })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Width (px)</Label>
          <NumberInput
            disabled={isLocked}
            min={1}
            max={8000}
            value={layer.width}
            onChange={(val) => {
              const next = Math.max(1, val);
              onUpdate(
                lockAspect ? { width: next, height: next } : { width: next }
              );
            }}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Height (px)</Label>
          <NumberInput
            disabled={isLocked}
            min={1}
            max={8000}
            value={layer.height}
            onChange={(val) => {
              const next = Math.max(1, val);
              onUpdate(
                lockAspect ? { width: next, height: next } : { height: next }
              );
            }}
          />
        </div>
        <div className="space-y-1.5 col-span-2">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">
              Rotation (°)
            </Label>
            <span className="text-xs text-muted-foreground font-mono">
              {normalizedRotation}°
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              disabled={isLocked}
              min={0}
              max={359}
              step={1}
              value={normalizedRotation}
              onPointerDown={beginAction}
              onPointerUp={endAction}
              onPointerCancel={endAction}
              onChange={(e) =>
                onUpdate({ rotation: parseFloat(e.target.value) || 0 })
              }
              className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            />
            <NumberInput
              disabled={isLocked}
              min={0}
              max={359}
              value={normalizedRotation}
              onChange={(val) =>
                onUpdate({ rotation: ((Math.round(val) % 360) + 360) % 360 })
              }
              className="w-16 h-8 text-xs font-mono text-center"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
