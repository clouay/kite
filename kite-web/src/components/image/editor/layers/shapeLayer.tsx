import React from "react";
import {
  CircleIcon,
  DiamondIcon,
  HexagonIcon,
  SquareIcon,
  StarIcon,
} from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Layer } from "@/lib/types/image.gen";
import {
  BackdropBlurControls,
  BorderControls,
  CornerRadiusControl,
  FillSettings,
  LayerBlurControls,
  ShadowControls,
  buildFillBackgroundStyle,
} from "./sharedControls";
import {
  LayerDefinition,
  LayerInspectorProps,
  LayerRenderProps,
} from "./types";

const POLYGON_POINTS: Record<string, string> = {
  star: "50,3 63,36 98,36 70,57 81,91 50,70 19,91 30,57 2,36 37,36",
  hexagon: "50,2 95,25 95,75 50,98 5,75 5,25",
  diamond: "50,2 98,50 50,98 2,50",
};

function ShapeCanvas({ layer, resolveColor }: LayerRenderProps) {
  if (
    layer.shape_type === "star" ||
    layer.shape_type === "hexagon" ||
    layer.shape_type === "diamond"
  ) {
    const fillId = `poly-grad-${layer.id}`;
    const hasGrad =
      layer.fill_type === "solid"
        ? false
        : Boolean(
            layer.gradient &&
              layer.gradient.stops &&
              layer.gradient.stops.length > 0 &&
              (layer.fill_type === "gradient" ||
                layer.fill_type === "linear-gradient" ||
                !layer.fill_type)
          );
    const fill = hasGrad
      ? `url(#${fillId})`
      : resolveColor(layer.color, "#2b2d31");

    return (
      <div className="w-full h-full pointer-events-none relative flex items-center justify-center overflow-hidden">
        <svg
          viewBox="0 0 100 100"
          className="w-full h-full"
          preserveAspectRatio={layer.freeform ? "none" : "xMidYMid meet"}
        >
          {hasGrad && (
            <defs>
              <linearGradient
                id={fillId}
                gradientTransform={`rotate(${layer.gradient!.angle || 90} 0.5 0.5)`}
              >
                {layer.gradient!.stops.map((s, i) => (
                  <stop
                    key={i}
                    offset={`${s.offset > 1 ? s.offset : s.offset * 100}%`}
                    stopColor={resolveColor(
                      s.color,
                      i === 0 ? "#000000" : "#f26522"
                    )}
                  />
                ))}
              </linearGradient>
            </defs>
          )}
          <polygon
            points={POLYGON_POINTS[layer.shape_type] || POLYGON_POINTS.star}
            fill={fill}
            stroke={
              layer.border_width
                ? resolveColor(layer.border_color, "transparent")
                : "none"
            }
            strokeWidth={
              layer.border_width
                ? layer.border_width * (100 / Math.max(1, layer.width))
                : 0
            }
            style={{
              filter: layer.shadow_color
                ? `drop-shadow(0 0 ${layer.shadow_blur || 10}px ${
                    layer.shadow_color
                  })`
                : undefined,
            }}
          />
        </svg>
      </div>
    );
  }

  const isCircle = layer.shape_type === "circle";
  const borderRadius = isCircle ? "9999px" : `${layer.border_radius || 0}px`;
  const { background } = buildFillBackgroundStyle(layer, resolveColor);
  const isGlass = Boolean(layer.backdrop_blur && layer.backdrop_blur > 0);

  return (
    <div
      className="w-full h-full pointer-events-none"
      style={{
        background,
        borderRadius,
        borderWidth: `${layer.border_width || (isGlass ? 1 : 0)}px`,
        borderColor: resolveColor(
          layer.border_color,
          isGlass ? "rgba(255, 255, 255, 0.2)" : "transparent"
        ),
        borderStyle: layer.border_width || isGlass ? "solid" : "none",
        boxShadow: layer.shadow_color
          ? `0 0 ${layer.shadow_blur || 10}px ${layer.shadow_color}`
          : isGlass
          ? "0 8px 32px 0 rgba(0, 0, 0, 0.3)"
          : undefined,
        backdropFilter: layer.backdrop_blur
          ? `blur(${layer.backdrop_blur}px)`
          : undefined,
        WebkitBackdropFilter: layer.backdrop_blur
          ? `blur(${layer.backdrop_blur}px)`
          : undefined,
        filter: layer.blur ? `blur(${layer.blur}px)` : undefined,
      }}
    />
  );
}

function ShapeSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="space-y-4 pt-3 border-t border-border/50">
      <div className="text-sm font-medium text-foreground">Shape &amp; Fill</div>

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Shape</Label>
        <Select
          value={layer.shape_type || "rectangle"}
          onValueChange={(val: any) => {
            if (val === "rectangle") {
              onUpdate({
                shape_type: "rectangle",
                freeform: true,
              });
            } else {
              const size = Math.max(layer.width, layer.height);
              onUpdate({
                shape_type: val,
                width: size,
                height: size,
                border_radius: val === "circle" ? 9999 : layer.border_radius,
                freeform: false,
              });
            }
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="rectangle">Rectangle</SelectItem>
            <SelectItem value="square">Square</SelectItem>
            <SelectItem value="circle">Circle</SelectItem>
            <SelectItem value="hexagon">Hexagon</SelectItem>
            <SelectItem value="diamond">Diamond</SelectItem>
            <SelectItem value="star">Star</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <FillSettings
        layer={layer}
        onUpdate={onUpdate}
        defaultColor="#2b2d31"
        defaultGradStart="#5865F2"
      />

      {layer.shape_type !== "circle" &&
        layer.shape_type !== "star" &&
        layer.shape_type !== "hexagon" &&
        layer.shape_type !== "diamond" && (
          <CornerRadiusControl
            value={layer.border_radius || 0}
            onChange={(border_radius) => onUpdate({ border_radius })}
            max={120}
          />
        )}
    </div>
  );
}

function ShapeAdvancedSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between pb-1">
        <div>
          <Label className="text-xs font-medium text-foreground">
            Lock 1:1 Aspect Ratio
          </Label>
          <div className="text-[11px] text-muted-foreground">
            Keeps width and height equal
          </div>
        </div>
        <Switch
          checked={!layer.freeform}
          onCheckedChange={(checked) => onUpdate({ freeform: !checked })}
        />
      </div>

      <BorderControls layer={layer} onUpdate={onUpdate} />
      <BackdropBlurControls layer={layer} onUpdate={onUpdate} />
      <LayerBlurControls layer={layer} onUpdate={onUpdate} />
      <ShadowControls layer={layer} onUpdate={onUpdate} />
    </div>
  );
}

export const shapeLayerDefinition: LayerDefinition = {
  type: "shape",
  meta: {
    title: "Shape Layer",
    description:
      "Vector shapes including rectangles, circles, and polygons with solid or gradient fills.",
    docsPage: "https://docs.kitebot.io/image-generation/layers#shape",
  },
  defaultFieldName: "items",
  getVisual: (shapeType?: string) => {
    if (shapeType === "circle") return { icon: CircleIcon, color: "#8b5cf6" };
    if (shapeType === "hexagon") return { icon: HexagonIcon, color: "#8b5cf6" };
    if (shapeType === "diamond") return { icon: DiamondIcon, color: "#eb459e" };
    if (shapeType === "star") return { icon: StarIcon, color: "#faa61a" };
    return { icon: SquareIcon, color: "#8b5cf6" };
  },
  getSubtitle: (layer: Layer) =>
    `${Math.round(layer.width)} × ${Math.round(layer.height)} px`,
  presets: [
    {
      id: "shape",
      section: "Shapes & Containers",
      title: "Rectangle",
      description: "Card container, divider, or panel.",
      icon: SquareIcon,
      color: "#8b5cf6",
      create: ({ x, y }) => ({
        name: "Rectangle",
        type: "shape",
        shape_type: "rectangle",
        freeform: true,
        x,
        y,
        width: 240,
        height: 120,
        color: "#2b2d31",
        border_radius: 8,
        border_width: 1,
        border_color: "#3f4147",
      }),
    },
    {
      id: "circle",
      section: "Shapes & Containers",
      title: "Circle",
      description: "Circular frame or accent shape.",
      icon: CircleIcon,
      color: "#8b5cf6",
      create: ({ x, y }) => ({
        name: "Circle",
        type: "shape",
        shape_type: "circle",
        freeform: false,
        x,
        y,
        width: 120,
        height: 120,
        color: "#5865F2",
        border_radius: 9999,
        border_width: 0,
      }),
    },
    {
      id: "hexagon",
      section: "Shapes & Containers",
      title: "Hexagon",
      description: "Six-sided polygon shape.",
      icon: HexagonIcon,
      color: "#8b5cf6",
      create: ({ x, y }) => ({
        name: "Hexagon",
        type: "shape",
        shape_type: "hexagon",
        freeform: false,
        x,
        y,
        width: 120,
        height: 120,
        color: "#5865F2",
        border_width: 0,
      }),
    },
    {
      id: "diamond",
      section: "Shapes & Containers",
      title: "Diamond",
      description: "Four-sided diamond shape.",
      icon: DiamondIcon,
      color: "#eb459e",
      create: ({ x, y }) => ({
        name: "Diamond",
        type: "shape",
        shape_type: "diamond",
        freeform: false,
        x,
        y,
        width: 120,
        height: 120,
        color: "#eb459e",
        border_width: 0,
      }),
    },
    {
      id: "star",
      section: "Shapes & Containers",
      title: "Star",
      description: "Five-pointed star icon.",
      icon: StarIcon,
      color: "#faa61a",
      create: ({ x, y }) => ({
        name: "Star",
        type: "shape",
        shape_type: "star",
        freeform: false,
        x,
        y,
        width: 100,
        height: 100,
        color: "#faa61a",
        border_width: 0,
      }),
    },
  ],
  CanvasComponent: ShapeCanvas,
  SettingsComponent: ShapeSettings,
  AdvancedSettingsComponent: ShapeAdvancedSettings,
};
