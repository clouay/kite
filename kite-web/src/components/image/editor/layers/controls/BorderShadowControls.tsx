import React from "react";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Layer } from "@/lib/types/image.gen";
import { useImageEditorStore } from "@/lib/image/state";
import { ColorInput } from "../../ColorPicker";

export function BorderControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const hasBorder = (layer.border_width || 0) > 0;
  return (
    <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/20">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium text-foreground">Border</Label>
          <div className="text-[11px] text-muted-foreground">
            Add an outline around this element
          </div>
        </div>
        <Switch
          checked={hasBorder}
          onCheckedChange={(checked) => {
            if (checked) {
              onUpdate({
                border_width:
                  layer.border_width && layer.border_width > 0
                    ? layer.border_width
                    : 2,
                border_color: layer.border_color || "#3f4147",
              });
            } else {
              onUpdate({ border_width: 0 });
            }
          }}
        />
      </div>

      {hasBorder && (
        <div className="pt-2 border-t border-border/40 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Width</Label>
              <span className="text-xs text-muted-foreground font-mono">
                {layer.border_width || 0}px
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={24}
                step={1}
                value={layer.border_width || 2}
                onPointerDown={beginAction}
                onPointerUp={endAction}
                onPointerCancel={endAction}
                onChange={(e) =>
                  onUpdate({ border_width: parseInt(e.target.value) || 1 })
                }
                className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
              />
              <NumberInput
                min={1}
                max={40}
                value={layer.border_width || 2}
                onChange={(val) => onUpdate({ border_width: Math.max(1, val) })}
                className="w-16 h-8 text-xs font-mono text-center"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              Border Color
            </Label>
            <ColorInput
              value={layer.border_color || "#3f4147"}
              onChange={(border_color) => onUpdate({ border_color })}
              placeholder="#3f4147"
            />
          </div>

          {layer.type === "image" &&
            !layer.mask &&
            !(layer.border_radius && layer.border_radius > 0) && (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Border Style
                </Label>
                <Select
                  value={layer.border_mode || "silhouette"}
                  onValueChange={(val) => onUpdate({ border_mode: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="silhouette">
                      Silhouette (Hugs transparent graphic)
                    </SelectItem>
                    <SelectItem value="box">
                      Bounding Box (Outer frame)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
        </div>
      )}
    </div>
  );
}

export function ShadowControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const hasShadow = (layer.shadow_blur || 0) > 0 || !!layer.shadow_color;
  return (
    <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/20">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium text-foreground">
            Drop Shadow
          </Label>
          <div className="text-[11px] text-muted-foreground">
            Soft shadow cast beneath this layer
          </div>
        </div>
        <Switch
          checked={hasShadow}
          onCheckedChange={(checked) => {
            if (checked) {
              onUpdate({
                shadow_blur:
                  layer.shadow_blur && layer.shadow_blur > 0
                    ? layer.shadow_blur
                    : 8,
                shadow_color: layer.shadow_color || "rgba(0, 0, 0, 0.5)",
              });
            } else {
              onUpdate({ shadow_blur: 0, shadow_color: undefined });
            }
          }}
        />
      </div>

      {hasShadow && (
        <div className="pt-2 border-t border-border/40 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">
                Blur Radius
              </Label>
              <span className="text-xs text-muted-foreground font-mono">
                {layer.shadow_blur || 0}px
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={40}
                step={1}
                value={layer.shadow_blur || 8}
                onPointerDown={beginAction}
                onPointerUp={endAction}
                onPointerCancel={endAction}
                onChange={(e) =>
                  onUpdate({ shadow_blur: parseInt(e.target.value) || 1 })
                }
                className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
              />
              <NumberInput
                min={1}
                max={60}
                value={layer.shadow_blur || 8}
                onChange={(val) => onUpdate({ shadow_blur: Math.max(1, val) })}
                className="w-16 h-8 text-xs font-mono text-center"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              Shadow Color
            </Label>
            <ColorInput
              value={layer.shadow_color || "rgba(0, 0, 0, 0.5)"}
              onChange={(shadow_color) => onUpdate({ shadow_color })}
              placeholder="rgba(0, 0, 0, 0.5)"
            />
          </div>

          {layer.type === "image" &&
            !layer.mask &&
            !(layer.border_radius && layer.border_radius > 0) && (
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Shadow Style
                </Label>
                <Select
                  value={layer.shadow_mode || "silhouette"}
                  onValueChange={(val) => onUpdate({ shadow_mode: val })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="silhouette">
                      Silhouette (Hugs transparent graphic)
                    </SelectItem>
                    <SelectItem value="box">
                      Bounding Box (Outer frame)
                    </SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
        </div>
      )}
    </div>
  );
}

export function BackdropBlurControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const hasBlur = (layer.backdrop_blur || 0) > 0;
  return (
    <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/20">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium text-foreground">
            Backdrop Blur
          </Label>
          <div className="text-[11px] text-muted-foreground">
            Frosted backdrop blur
          </div>
        </div>
        <Switch
          checked={hasBlur}
          onCheckedChange={(checked) => {
            if (checked) {
              onUpdate({
                backdrop_blur:
                  layer.backdrop_blur && layer.backdrop_blur > 0
                    ? layer.backdrop_blur
                    : 16,
                border_width: layer.border_width || 1,
                border_color: layer.border_color || "rgba(255, 255, 255, 0.2)",
              });
            } else {
              onUpdate({ backdrop_blur: 0 });
            }
          }}
        />
      </div>

      {hasBlur && (
        <div className="pt-2 border-t border-border/40 space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">
              Blur Intensity
            </Label>
            <span className="text-xs text-muted-foreground font-mono">
              {layer.backdrop_blur || 0}px
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={1}
              max={48}
              step={1}
              value={layer.backdrop_blur || 12}
              onPointerDown={beginAction}
              onPointerUp={endAction}
              onPointerCancel={endAction}
              onChange={(e) =>
                onUpdate({ backdrop_blur: parseInt(e.target.value) || 1 })
              }
              className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
            />
            <NumberInput
              min={1}
              max={48}
              value={layer.backdrop_blur || 12}
              onChange={(val) => onUpdate({ backdrop_blur: Math.max(1, val) })}
              className="w-16 h-8 text-xs font-mono text-center"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function LayerBlurControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const hasBlur = (layer.blur || 0) > 0;
  return (
    <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/20">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium text-foreground">
            Layer Blur
          </Label>
          <div className="text-[11px] text-muted-foreground">
            Gaussian blur on this element
          </div>
        </div>
        <Switch
          checked={hasBlur}
          onCheckedChange={(checked) => {
            if (checked) {
              onUpdate({ blur: layer.blur && layer.blur > 0 ? layer.blur : 8 });
            } else {
              onUpdate({ blur: 0 });
            }
          }}
        />
      </div>

      {hasBlur && (
        <div className="pt-2 border-t border-border/40 space-y-1.5">
          <div className="flex items-center justify-between">
            <Label className="text-xs text-muted-foreground">Blur Radius</Label>
            <span className="text-xs text-muted-foreground font-mono">
              {layer.blur || 0}px
            </span>
          </div>
          <div className="flex items-center gap-3">
            <input
              type="range"
              min={1}
              max={24}
              step={1}
              value={layer.blur || 8}
              onPointerDown={beginAction}
              onPointerUp={endAction}
              onPointerCancel={endAction}
              onChange={(e) =>
                onUpdate({ blur: parseInt(e.target.value) || 1 })
              }
              className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
            />
            <NumberInput
              min={1}
              max={24}
              value={layer.blur || 8}
              onChange={(val) => onUpdate({ blur: Math.max(1, val) })}
              className="w-16 h-8 text-xs font-mono text-center"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function OverlayTintControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const hasOverlay = !!layer.overlay_color;
  return (
    <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/20">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium text-foreground">
            Color Overlay
          </Label>
          <div className="text-[11px] text-muted-foreground">
            Tint or darken image for text legibility
          </div>
        </div>
        <Switch
          checked={hasOverlay}
          onCheckedChange={(checked) => {
            if (checked) {
              onUpdate({
                overlay_color: layer.overlay_color || "rgba(0, 0, 0, 0.35)",
              });
            } else {
              onUpdate({ overlay_color: undefined });
            }
          }}
        />
      </div>

      {hasOverlay && (
        <div className="pt-2 border-t border-border/40 space-y-1.5">
          <Label className="text-xs text-muted-foreground">Overlay Color</Label>
          <ColorInput
            value={layer.overlay_color || "rgba(0, 0, 0, 0.35)"}
            onChange={(overlay_color) => onUpdate({ overlay_color })}
            placeholder="rgba(0, 0, 0, 0.35)"
          />
        </div>
      )}
    </div>
  );
}

export function TextOutlineControls({
  layer,
  onUpdate,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
}) {
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const hasOutline = (layer.stroke_width || 0) > 0;
  return (
    <div className="space-y-3 p-3 rounded-lg border border-border/50 bg-muted/20">
      <div className="flex items-center justify-between">
        <div>
          <Label className="text-xs font-medium text-foreground">
            Text Outline
          </Label>
          <div className="text-[11px] text-muted-foreground">
            Contour stroke around text letters
          </div>
        </div>
        <Switch
          checked={hasOutline}
          onCheckedChange={(checked) => {
            if (checked) {
              onUpdate({
                stroke_width:
                  layer.stroke_width && layer.stroke_width > 0
                    ? layer.stroke_width
                    : 2,
                stroke_color: layer.stroke_color || "#000000",
              });
            } else {
              onUpdate({ stroke_width: 0 });
            }
          }}
        />
      </div>

      {hasOutline && (
        <div className="pt-2 border-t border-border/40 space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">
                Stroke Width
              </Label>
              <span className="text-xs text-muted-foreground font-mono">
                {layer.stroke_width || 0}px
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={1}
                max={8}
                step={1}
                value={layer.stroke_width || 2}
                onPointerDown={beginAction}
                onPointerUp={endAction}
                onPointerCancel={endAction}
                onChange={(e) =>
                  onUpdate({ stroke_width: parseInt(e.target.value) || 1 })
                }
                className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
              />
              <NumberInput
                min={1}
                max={8}
                value={layer.stroke_width || 2}
                onChange={(val) => onUpdate({ stroke_width: Math.max(1, val) })}
                className="w-16 h-8 text-xs font-mono text-center"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">
              Outline Color
            </Label>
            <ColorInput
              value={layer.stroke_color || "#000000"}
              onChange={(stroke_color) => onUpdate({ stroke_color })}
              placeholder="#000000"
            />
          </div>
        </div>
      )}
    </div>
  );
}
