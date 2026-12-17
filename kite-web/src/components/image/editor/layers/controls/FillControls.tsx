import React from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { useImageEditorStore } from "@/lib/image/state";
import { Layer } from "@/lib/types/image.gen";
import { ColorInput } from "../../ColorPicker";

export function FillSettings({
  layer,
  onUpdate,
  defaultColor,
  defaultGradStart,
}: {
  layer: Layer;
  onUpdate: (data: Partial<Layer>) => void;
  defaultColor: string;
  defaultGradStart: string;
}) {
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const isGrad =
    layer.fill_type === "solid"
      ? false
      : Boolean(
          layer.fill_type === "gradient" ||
            layer.fill_type === "linear-gradient" ||
            (!layer.fill_type &&
              layer.gradient?.stops &&
              layer.gradient.stops.length > 0)
        );

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Fill Type</Label>
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            variant={isGrad ? "outline" : "secondary"}
            size="sm"
            onClick={() =>
              onUpdate({
                fill_type: "solid",
                color: layer.color || defaultColor,
              })
            }
          >
            Solid Color
          </Button>
          <Button
            type="button"
            variant={isGrad ? "secondary" : "outline"}
            size="sm"
            onClick={() => {
              const existingGrad =
                layer.gradient &&
                layer.gradient.stops &&
                layer.gradient.stops.length >= 2
                  ? layer.gradient
                  : {
                      angle: 90,
                      stops: [
                        {
                          offset: 0,
                          color: layer.color || defaultGradStart,
                        },
                        { offset: 100, color: "#eb459e" },
                      ],
                    };
              onUpdate({
                fill_type: "linear-gradient",
                gradient: existingGrad,
              });
            }}
          >
            Gradient
          </Button>
        </div>
      </div>

      {!isGrad ? (
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Color</Label>
          <ColorInput
            value={layer.color || defaultColor}
            onChange={(color) =>
              onUpdate({
                color,
                fill_type: "solid",
              })
            }
            placeholder={defaultColor}
          />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Start Color</Label>
            <ColorInput
              value={layer.gradient?.stops?.[0]?.color || "#5865F2"}
              onChange={(color) => {
                const stops = [
                  ...(layer.gradient?.stops || [
                    { offset: 0, color: "#5865F2" },
                    { offset: 100, color: "#eb459e" },
                  ]),
                ];
                stops[0] = { offset: 0, color };
                onUpdate({
                  fill_type: "linear-gradient",
                  gradient: {
                    angle: layer.gradient?.angle ?? 90,
                    stops,
                  },
                });
              }}
              placeholder="#5865F2"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">End Color</Label>
            <ColorInput
              value={layer.gradient?.stops?.[1]?.color || "#eb459e"}
              onChange={(color) => {
                const stops = [
                  ...(layer.gradient?.stops || [
                    { offset: 0, color: "#5865F2" },
                    { offset: 100, color: "#eb459e" },
                  ]),
                ];
                stops[1] = { offset: 100, color };
                onUpdate({
                  fill_type: "linear-gradient",
                  gradient: {
                    angle: layer.gradient?.angle ?? 90,
                    stops,
                  },
                });
              }}
              placeholder="#eb459e"
            />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">Angle (°)</Label>
              <span className="text-xs text-muted-foreground font-mono">
                {layer.gradient?.angle ?? 90}°
              </span>
            </div>
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={360}
                step={1}
                value={layer.gradient?.angle ?? 90}
                onPointerDown={beginAction}
                onPointerUp={endAction}
                onPointerCancel={endAction}
                onChange={(e) =>
                  onUpdate({
                    fill_type: "linear-gradient",
                    gradient: {
                      angle: parseFloat(e.target.value) || 0,
                      stops: layer.gradient?.stops || [
                        { offset: 0, color: "#5865F2" },
                        { offset: 100, color: "#eb459e" },
                      ],
                    },
                  })
                }
                className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
              />
              <NumberInput
                min={0}
                max={360}
                value={layer.gradient?.angle ?? 90}
                onChange={(angle) =>
                  onUpdate({
                    fill_type: "linear-gradient",
                    gradient: {
                      angle,
                      stops: layer.gradient?.stops || [
                        { offset: 0, color: "#5865F2" },
                        { offset: 100, color: "#eb459e" },
                      ],
                    },
                  })
                }
                className="w-16 h-8 text-xs font-mono text-center"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
