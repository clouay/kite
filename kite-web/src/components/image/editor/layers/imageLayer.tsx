import React from "react";
import { ImageIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  ShadowControls,
  VariableFieldInput,
  getClipPathForPolygon,
} from "./sharedControls";
import {
  LayerDefinition,
  LayerInspectorProps,
  LayerRenderProps,
} from "./types";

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

  const clipPath = getClipPathForPolygon(layer.mask);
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

  const imgFilters: string[] = [];
  if (layer.blur) {
    imgFilters.push(`blur(${layer.blur}px)`);
  }

  if (isSilhouetteBorder && (layer.border_width || 0) > 0) {
    const bw = layer.border_width || 0;
    const bc = resolveColor(layer.border_color, "#ffffff");
    if (bw > 0 && bc) {
      const steps = 16;
      for (let i = 0; i < steps; i++) {
        const angle = (i * 2 * Math.PI) / steps;
        const dx = (Math.cos(angle) * bw).toFixed(1);
        const dy = (Math.sin(angle) * bw).toFixed(1);
        imgFilters.push(`drop-shadow(${dx}px ${dy}px 0 ${bc})`);
      }
    }
  }

  if (isSilhouetteShadow && layer.shadow_color) {
    const sBlur = layer.shadow_blur || 10;
    imgFilters.push(`drop-shadow(0px 2px ${sBlur}px ${layer.shadow_color})`);
  }

  return (
    <div className="w-full h-full relative pointer-events-none">
      <div
        className="w-full h-full relative"
        style={{
          overflow:
            isSilhouetteBorder || isSilhouetteShadow ? "visible" : "hidden",
          borderRadius:
            layer.mask === "circle" ? "9999px" : `${layer.border_radius || 0}px`,
          borderWidth: !isSilhouetteBorder
            ? `${layer.border_width || 0}px`
            : 0,
          borderColor: !isSilhouetteBorder
            ? resolveColor(layer.border_color, "transparent")
            : "transparent",
          borderStyle:
            !isSilhouetteBorder && layer.border_width ? "solid" : "none",
          boxShadow:
            !isSilhouetteShadow && layer.shadow_color
              ? `0 0 ${layer.shadow_blur || 10}px ${layer.shadow_color}`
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
            style={{ backgroundColor: layer.overlay_color }}
          />
        )}
      </div>
    </div>
  );
}

function ImageSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="space-y-4 pt-3 border-t border-border/50">
      <div className="space-y-1.5">
        <Label className="text-sm font-medium text-foreground">Image URL</Label>
        <VariableFieldInput
          value={layer.image_url || ""}
          onChange={(image_url) => onUpdate({ image_url })}
          defaultVarName="avatar_url"
          defaultSampleValue={DEFAULT_PLACEHOLDER_PHOTO}
          placeholder="https://... or {{user.avatar}}"
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Fit</Label>
        <Select
          value={layer.object_fit || "cover"}
          onValueChange={(val: any) => onUpdate({ object_fit: val })}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="cover">Cover (Crop to fill)</SelectItem>
            <SelectItem value="contain">Contain (Fit inside)</SelectItem>
            <SelectItem value="fill">Fill (Stretch)</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <CornerRadiusControl
        value={layer.border_radius || 0}
        onChange={(border_radius) => onUpdate({ border_radius })}
        max={150}
      />
    </div>
  );
}

function ImageAdvancedSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="space-y-3">
      <BorderControls layer={layer} onUpdate={onUpdate} />
      <LayerBlurControls layer={layer} onUpdate={onUpdate} />
      <ShadowControls layer={layer} onUpdate={onUpdate} />

      <div className="space-y-1.5 pt-1">
        <Label className="text-xs text-muted-foreground">Shape Mask</Label>
        <Select
          value={layer.mask || "none"}
          onValueChange={(val: any) =>
            onUpdate({ mask: val === "none" ? undefined : val })
          }
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="none">None (Standard)</SelectItem>
            <SelectItem value="circle">Circle</SelectItem>
            <SelectItem value="hexagon">Hexagon</SelectItem>
            <SelectItem value="diamond">Diamond</SelectItem>
            <SelectItem value="star">Star</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}

export const imageLayerDefinition: LayerDefinition = {
  type: "image",
  meta: {
    title: "Image / Avatar Layer",
    description:
      "Displays images or avatars with aspect fitting, polygon masks, borders, and filters.",
    docsPage: "https://docs.kitebot.io/image-generation/layers#image",
  },
  defaultFieldName: "image_url",
  getVisual: () => ({ icon: ImageIcon, color: "#10b981" }),
  getSubtitle: (layer: Layer) => {
    if (layer.image_url) {
      if (
        layer.image_url.startsWith("{{") &&
        layer.image_url.endsWith("}}")
      ) {
        return layer.image_url;
      }
      return layer.mask ? `${layer.mask} mask` : "Image";
    }
    return layer.mask ? `${layer.mask} mask` : "Custom image";
  },
  presets: [
    {
      id: "image",
      section: "Core Elements",
      title: "Image / Avatar",
      description: "Custom graphic or profile picture.",
      icon: ImageIcon,
      color: "#10b981",
      create: ({ x, y }) => ({
        name: "Image / Avatar",
        type: "image",
        x,
        y,
        width: 120,
        height: 120,
        image_url: DEFAULT_PLACEHOLDER_PHOTO,
        border_radius: 12,
        object_fit: "cover",
      }),
    },
  ],
  CanvasComponent: ImageCanvas,
  SettingsComponent: ImageSettings,
  AdvancedSettingsComponent: ImageAdvancedSettings,
};
