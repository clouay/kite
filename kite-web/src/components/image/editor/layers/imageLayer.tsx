import React from "react";
import env from "@/lib/env/client";
import { ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { DEFAULT_PLACEHOLDER_PHOTO } from "@/lib/image/state";
import {
  interpolateTemplate,
  resolveLayerValueClient,
} from "@/lib/image/interpolate";
import { Layer } from "@/lib/types/image.gen";
import {
  BorderControls,
  CornerRadiusControl,
  LayerBlurControls,
  OverlayTintControls,
  ShadowControls,
  VariableFieldInput,
  getClipPathForPolygon,
} from "./sharedControls";
import {
  LayerDefinition,
  LayerInspectorProps,
  LayerRenderProps,
} from "./types";

const IMAGE_MASK_POLYGON_POINTS: Record<string, string> = {
  hexagon: "50,0 95,25 95,75 50,100 5,75 5,25",
  diamond: "50,0 100,50 50,100 0,50",
  star: "50,3 63,36 98,36 70,57 81,91 50,70 19,91 30,57 2,36 37,36",
};

function ImageCanvas({ layer, sampleData, resolveColor }: LayerRenderProps) {
  const imgSrc = resolveLayerValueClient(
    layer,
    "image_url",
    layer.image_url || "",
    sampleData
  );
  const rawUrl = interpolateTemplate(imgSrc, sampleData).trim();
  const isValidUrl =
    rawUrl.startsWith("http://") ||
    rawUrl.startsWith("https://") ||
    rawUrl.startsWith("data:") ||
    rawUrl.startsWith("blob:") ||
    rawUrl.startsWith("/");
  const finalImgUrl = isValidUrl ? rawUrl : DEFAULT_PLACEHOLDER_PHOTO;

  const isCircleMask = layer.mask === "circle";
  const isPolygonMask =
    layer.mask === "hexagon" ||
    layer.mask === "diamond" ||
    layer.mask === "star";
  const clipPath = isPolygonMask
    ? getClipPathForPolygon(layer.mask)
    : undefined;

  const isSilhouetteBorder =
    layer.border_mode === "silhouette" ||
    (!layer.border_mode &&
      !layer.mask &&
      (!layer.border_radius || layer.border_radius === 0));

  const isSilhouetteShadow =
    layer.shadow_mode === "silhouette" ||
    (!layer.shadow_mode &&
      !layer.mask &&
      (!layer.border_radius || layer.border_radius === 0));

  const bw = layer.border_width || 0;
  const bc = resolveColor(layer.border_color, "#ffffff");
  const hasShadow = Boolean(
    layer.shadow_color || (layer.shadow_blur && layer.shadow_blur > 0)
  );
  const shadowColor = resolveColor(layer.shadow_color, "rgba(0,0,0,0.45)");
  const shadowBlur = layer.shadow_blur || 10;

  const safeFilterKey = layer.id.replace(/[^a-zA-Z0-9_-]/g, "") || "layer";
  const silFilterId = `img-sil-border-${safeFilterKey}`;
  const useSilhouetteBorderFilter = isSilhouetteBorder && bw > 0 && Boolean(bc);

  const imgFilters: string[] = [];
  if (layer.blur) {
    imgFilters.push(`blur(${layer.blur}px)`);
  }
  if (useSilhouetteBorderFilter) {
    imgFilters.push(`url(#${silFilterId})`);
  }
  if (isSilhouetteShadow && hasShadow) {
    imgFilters.push(`drop-shadow(0px 2px ${shadowBlur}px ${shadowColor})`);
  }

  const outerPolygonShadowFilter =
    isPolygonMask && hasShadow
      ? `drop-shadow(0px 2px ${shadowBlur}px ${shadowColor})`
      : undefined;

  const polygonPoints = isPolygonMask
    ? IMAGE_MASK_POLYGON_POINTS[layer.mask || ""]
    : undefined;

  return (
    <div
      className="w-full h-full relative pointer-events-none"
      style={{
        filter: outerPolygonShadowFilter,
      }}
    >
      {useSilhouetteBorderFilter && (
        <svg
          width="0"
          height="0"
          aria-hidden="true"
          className="absolute pointer-events-none overflow-hidden"
        >
          <defs>
            <filter
              id={silFilterId}
              x="-50%"
              y="-50%"
              width="200%"
              height="200%"
            >
              <feMorphology
                in="SourceAlpha"
                operator="dilate"
                radius={bw}
                result="dilated"
              />
              <feFlood floodColor={bc} result="floodColor" />
              <feComposite
                in="floodColor"
                in2="dilated"
                operator="in"
                result="outline"
              />
              <feMerge>
                <feMergeNode in="outline" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
        </svg>
      )}
      <div
        className="w-full h-full relative"
        style={{
          overflow:
            isSilhouetteBorder || isSilhouetteShadow ? "visible" : "hidden",
          borderRadius: isCircleMask
            ? "9999px"
            : isPolygonMask
            ? undefined
            : `${layer.border_radius || 0}px`,
          borderWidth:
            !isSilhouetteBorder && !isPolygonMask && bw > 0 ? `${bw}px` : 0,
          borderColor:
            !isSilhouetteBorder && !isPolygonMask
              ? resolveColor(layer.border_color, "transparent")
              : "transparent",
          borderStyle:
            !isSilhouetteBorder && !isPolygonMask && bw > 0 ? "solid" : "none",
          boxShadow:
            !isSilhouetteShadow && !isPolygonMask && hasShadow
              ? `0 2px ${shadowBlur}px ${shadowColor}`
              : undefined,
          clipPath,
        }}
      >
        <img
          src={finalImgUrl}
          alt={layer.name}
          className="w-full h-full pointer-events-none"
          style={{
            objectFit: (layer.object_fit as any) || "cover",
            filter: imgFilters.length > 0 ? imgFilters.join(" ") : undefined,
          }}
          draggable={false}
        />
        {layer.overlay_color && (
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              backgroundColor: resolveColor(
                layer.overlay_color,
                "rgba(0,0,0,0.5)"
              ),
            }}
          />
        )}
        {isPolygonMask && polygonPoints && bw > 0 && (
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <polygon
              points={polygonPoints}
              fill="none"
              stroke={bc}
              strokeWidth={bw * 2}
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="miter"
            />
          </svg>
        )}
      </div>
    </div>
  );
}

function ImageSettings({ layer, onUpdate }: LayerInspectorProps) {
  const currentMask = layer.mask || "none";
  const currentFit = layer.object_fit || "cover";

  return (
    <div className="space-y-4 pt-3 border-t border-border/50">
      <div className="space-y-1.5">
        <Label className="text-sm font-medium text-foreground">Image URL</Label>
        <VariableFieldInput
          value={layer.image_url || ""}
          onChange={(image_url) => onUpdate({ image_url })}
          defaultVarName="avatar_url"
          placeholder="https://... or {{user.avatar_url}}"
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Shape Mask</Label>
        <div className="grid grid-cols-5 gap-1">
          {[
            { value: "none", label: "None" },
            { value: "circle", label: "Circle" },
            { value: "hexagon", label: "Hex" },
            { value: "diamond", label: "Diamond" },
            { value: "star", label: "Star" },
          ].map((opt) => (
            <Button
              key={opt.value}
              type="button"
              variant={currentMask === opt.value ? "secondary" : "outline"}
              size="sm"
              className="h-8 px-1 text-xs"
              onClick={() =>
                onUpdate({
                  mask: opt.value === "none" ? undefined : opt.value,
                })
              }
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Fit</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { value: "cover", label: "Cover" },
            { value: "contain", label: "Contain" },
            { value: "fill", label: "Fill" },
          ].map((opt) => (
            <Button
              key={opt.value}
              type="button"
              variant={currentFit === opt.value ? "secondary" : "outline"}
              size="sm"
              className="h-8 text-xs"
              onClick={() => onUpdate({ object_fit: opt.value })}
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      {!layer.mask && (
        <CornerRadiusControl
          value={layer.border_radius || 0}
          onChange={(border_radius) => onUpdate({ border_radius })}
          max={150}
        />
      )}

      <BorderControls layer={layer} onUpdate={onUpdate} />
    </div>
  );
}

function ImageAdvancedSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="space-y-3">
      <OverlayTintControls layer={layer} onUpdate={onUpdate} />
      <ShadowControls layer={layer} onUpdate={onUpdate} />
      <LayerBlurControls layer={layer} onUpdate={onUpdate} />
    </div>
  );
}

export const imageLayerDefinition: LayerDefinition = {
  type: "image",
  meta: {
    title: "Image Layer",
    description:
      "Displays images or avatars with aspect fitting, polygon masks, borders, and filters.",
    docsPage: `${env.NEXT_PUBLIC_DOCS_LINK}/reference/image-templates#image`,
  },
  defaultFieldName: "image_url",
  getVisual: () => ({ icon: ImageIcon, color: "#10b981" }),
  getSubtitle: (layer: Layer) => {
    if (layer.image_url) {
      if (layer.image_url.startsWith("{{") && layer.image_url.endsWith("}}")) {
        return layer.image_url;
      }
      return layer.mask ? `${layer.mask} mask` : "Image";
    }
    return layer.mask ? `${layer.mask} mask` : "Custom image";
  },
  presets: [
    {
      id: "image",
      section: "Elements",
      title: "Image",
      description: "Photo, logo, or user avatar.",
      icon: ImageIcon,
      color: "#10b981",
      create: ({ x, y }) => ({
        name: "Image",
        type: "image",
        x,
        y,
        width: 120,
        height: 120,
        image_url: "",
        border_radius: 12,
        object_fit: "cover",
      }),
    },
  ],
  CanvasComponent: ImageCanvas,
  SettingsComponent: ImageSettings,
  AdvancedSettingsComponent: ImageAdvancedSettings,
};
