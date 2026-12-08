import React from "react";
import env from "@/lib/env/client";
import {
  AlignCenterHorizontalIcon,
  AlignCenterIcon,
  AlignEndHorizontalIcon,
  AlignLeftIcon,
  AlignRightIcon,
  AlignStartHorizontalIcon,
  TypeIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  interpolateTemplate,
  resolveLayerValueClient,
} from "@/lib/image/interpolate";
import { Layer } from "@/lib/types/image.gen";
import { ColorInput } from "../ColorPicker";
import {
  FontSelect,
  ShadowControls,
  TextOutlineControls,
  VariableFieldInput,
} from "./sharedControls";
import {
  LayerDefinition,
  LayerInspectorProps,
  LayerRenderProps,
} from "./types";

function TextCanvas({
  layer,
  sampleData,
  resolveColor,
  isEditingText,
  setIsEditingText,
  draftText,
  setDraftText,
  onUpdateLayer,
}: LayerRenderProps) {
  const rawAlign = String(layer.text_align || "left").toLowerCase();
  let hAlign: "left" | "center" | "right" = "left";
  let vAlign: "top" | "middle" | "bottom" =
    (layer.vertical_align as any) || "middle";

  if (rawAlign.includes("top")) vAlign = "top";
  else if (rawAlign.includes("bottom")) vAlign = "bottom";

  if (rawAlign.includes("right")) hAlign = "right";
  else if (rawAlign.includes("center") || rawAlign === "middle")
    hAlign = "center";
  else hAlign = "left";

  if (isEditingText) {
    return (
      <textarea
        autoFocus
        value={draftText}
        onChange={(e) => {
          setDraftText(e.target.value);
          onUpdateLayer(layer.id, { content: e.target.value });
        }}
        onBlur={() => setIsEditingText(false)}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape" || (e.key === "Enter" && !e.shiftKey)) {
            e.preventDefault();
            setIsEditingText(false);
          }
        }}
        className="nodrag nopan w-full h-full bg-background/90 text-foreground border border-primary rounded px-1.5 py-0.5 outline-none resize-none"
        style={{
          fontSize: `${layer.font_size || 16}px`,
          fontFamily: layer.font_family || "inherit",
          fontWeight: layer.font_family?.toLowerCase().includes("bebas")
            ? "normal"
            : layer.font_weight || "normal",
          fontStyle: layer.font_style || "normal",
          textAlign: hAlign,
        }}
      />
    );
  }

  const rawContent = resolveLayerValueClient(
    layer,
    "text",
    layer.content || "",
    sampleData
  );
  let renderedText = interpolateTemplate(rawContent, sampleData);
  if (layer.text_transform === "uppercase") {
    renderedText = renderedText.toUpperCase();
  } else if (layer.text_transform === "lowercase") {
    renderedText = renderedText.toLowerCase();
  }

  let fontSize = layer.font_size || 16;
  if (layer.auto_fit && renderedText.length > 0 && layer.width > 0) {
    const approxCharWidth = fontSize * 0.56;
    const estimatedWidth = renderedText.length * approxCharWidth;
    if (estimatedWidth > layer.width) {
      fontSize = Math.max(
        10,
        Math.floor(layer.width / Math.max(1, renderedText.length) / 0.56)
      );
    }
  }

  const alignItems =
    vAlign === "top"
      ? "flex-start"
      : vAlign === "bottom"
      ? "flex-end"
      : "center";
  const justifyContent =
    hAlign === "center"
      ? "center"
      : hAlign === "right"
      ? "flex-end"
      : "flex-start";

  return (
    <div
      className="w-full h-full flex pointer-events-none overflow-hidden"
      style={{
        alignItems,
        justifyContent,
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "100%",
          fontSize: `${fontSize}px`,
          fontFamily: layer.font_family || "inherit",
          fontWeight: layer.font_family?.toLowerCase().includes("bebas")
            ? "normal"
            : layer.font_weight || "normal",
          fontStyle: layer.font_style || "normal",
          lineHeight: layer.line_height || 1.25,
          letterSpacing: layer.letter_spacing
            ? `${layer.letter_spacing}px`
            : undefined,
          color: resolveColor(layer.color, "#ffffff"),
          textAlign: hAlign,
          whiteSpace: layer.truncate ? "nowrap" : "pre-wrap",
          wordBreak: "break-word",
          overflowWrap: "break-word",
          textOverflow: layer.truncate ? "ellipsis" : "clip",
          overflow: layer.truncate ? "hidden" : "visible",
          WebkitTextStroke:
            layer.stroke_width && layer.stroke_color
              ? `${layer.stroke_width}px ${resolveColor(layer.stroke_color)}`
              : undefined,
          textShadow: layer.shadow_color
            ? `0 0 ${layer.shadow_blur || 4}px ${layer.shadow_color}`
            : undefined,
        }}
      >
        {renderedText}
      </div>
    </div>
  );
}

function TextSettings({ layer, onUpdate }: LayerInspectorProps) {
  const raw = (layer.text_align || "left").toLowerCase();
  const hAlign = raw.includes("right")
    ? "right"
    : raw.includes("center") || raw === "middle"
    ? "center"
    : "left";
  const vAlign = layer.vertical_align
    ? layer.vertical_align.toLowerCase()
    : raw.includes("top")
    ? "top"
    : raw.includes("bottom")
    ? "bottom"
    : "middle";

  const isItalic = layer.font_style === "italic";
  const currentCase = layer.text_transform || "none";
  const overflowMode: "wrap" | "auto_fit" | "truncate" = layer.auto_fit
    ? "auto_fit"
    : layer.truncate
    ? "truncate"
    : "wrap";

  return (
    <div className="space-y-4 pt-3 border-t border-border/50">
      <div className="space-y-1.5">
        <Label className="text-sm font-medium text-foreground">
          Text Content
        </Label>
        <VariableFieldInput
          value={layer.content || ""}
          onChange={(content) => onUpdate({ content })}
          multiline
          rows={3}
          defaultVarName={
            (layer.name || "text")
              .toLowerCase()
              .replace(/[^a-z0-9_]+/g, "_")
              .replace(/^_+|_+$/g, "") || "text"
          }
          placeholder="e.g. Welcome {{user.username}}!"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Font</Label>
          <FontSelect
            value={layer.font_family || "inherit"}
            onChange={(val) => onUpdate({ font_family: val })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Size (px)</Label>
          <NumberInput
            min={6}
            max={300}
            value={layer.font_size || 16}
            onChange={(val) => onUpdate({ font_size: val })}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Weight</Label>
          <Select
            value={layer.font_weight || "normal"}
            onValueChange={(val) => onUpdate({ font_weight: val })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Regular</SelectItem>
              <SelectItem value="500">Medium</SelectItem>
              <SelectItem value="600">Semibold</SelectItem>
              <SelectItem value="bold">Bold</SelectItem>
              <SelectItem value="900">Black</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Color</Label>
          <ColorInput
            value={layer.color || "#ffffff"}
            onChange={(color) => onUpdate({ color })}
            placeholder="#ffffff"
          />
        </div>
      </div>

      {/* Style & Case */}
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Style</Label>
          <Button
            type="button"
            variant={isItalic ? "secondary" : "outline"}
            size="sm"
            className="w-full h-8 text-xs gap-1.5"
            onClick={() =>
              onUpdate({ font_style: isItalic ? "normal" : "italic" })
            }
          >
            <span className="italic font-serif font-semibold">I</span>
            <span>Italic</span>
          </Button>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Case</Label>
          <div className="grid grid-cols-3 gap-1">
            {[
              { value: "none", label: "Aa", title: "Default case" },
              { value: "uppercase", label: "AA", title: "UPPERCASE" },
              { value: "lowercase", label: "aa", title: "lowercase" },
            ].map((opt) => (
              <Button
                key={opt.value}
                type="button"
                variant={currentCase === opt.value ? "secondary" : "outline"}
                size="sm"
                className="h-8 px-0 text-xs font-medium"
                title={opt.title}
                onClick={() => onUpdate({ text_transform: opt.value })}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>
      </div>

      {/* Horizontal + Vertical Alignment */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Alignment</Label>
        <div className="flex items-center gap-2">
          <div className="grid grid-cols-3 gap-1 flex-1 p-1 rounded-md border border-border/50 bg-muted/20">
            {[
              { value: "left", icon: AlignLeftIcon, title: "Align Left" },
              { value: "center", icon: AlignCenterIcon, title: "Align Center" },
              { value: "right", icon: AlignRightIcon, title: "Align Right" },
            ].map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.value}
                  type="button"
                  title={opt.title}
                  onClick={() =>
                    onUpdate({ text_align: opt.value, vertical_align: vAlign })
                  }
                  className={cn(
                    "h-7 rounded flex items-center justify-center transition-colors",
                    hAlign === opt.value
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-3 gap-1 flex-1 p-1 rounded-md border border-border/50 bg-muted/20">
            {[
              {
                value: "top",
                icon: AlignStartHorizontalIcon,
                title: "Align Top",
              },
              {
                value: "middle",
                icon: AlignCenterHorizontalIcon,
                title: "Align Middle",
              },
              {
                value: "bottom",
                icon: AlignEndHorizontalIcon,
                title: "Align Bottom",
              },
            ].map((opt) => {
              const Icon = opt.icon;
              return (
                <button
                  key={opt.value}
                  type="button"
                  title={opt.title}
                  onClick={() =>
                    onUpdate({ text_align: hAlign, vertical_align: opt.value })
                  }
                  className={cn(
                    "h-7 rounded flex items-center justify-center transition-colors",
                    vAlign === opt.value
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Overflow Behavior */}
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Text Overflow</Label>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: "wrap", label: "Wrap" },
            { id: "auto_fit", label: "Auto-fit" },
            { id: "truncate", label: "Truncate" },
          ].map((opt) => (
            <Button
              key={opt.id}
              type="button"
              variant={overflowMode === opt.id ? "secondary" : "outline"}
              size="sm"
              className="h-8 text-xs"
              onClick={() =>
                onUpdate({
                  auto_fit: opt.id === "auto_fit",
                  truncate: opt.id === "truncate",
                })
              }
            >
              {opt.label}
            </Button>
          ))}
        </div>
      </div>

      <TextOutlineControls layer={layer} onUpdate={onUpdate} />
      <ShadowControls layer={layer} onUpdate={onUpdate} />
    </div>
  );
}

function TextAdvancedSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Line Height</Label>
        <Input
          type="number"
          step={0.05}
          min={0.5}
          max={3}
          value={layer.line_height ?? 1.25}
          onChange={(e) =>
            onUpdate({
              line_height: parseFloat(e.target.value) || 1.25,
            })
          }
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">
          Letter Spacing (px)
        </Label>
        <Input
          type="number"
          step={0.5}
          min={-5}
          max={20}
          value={layer.letter_spacing ?? 0}
          onChange={(e) =>
            onUpdate({
              letter_spacing: parseFloat(e.target.value) || 0,
            })
          }
        />
      </div>
    </div>
  );
}

export const textLayerDefinition: LayerDefinition = {
  type: "text",
  meta: {
    title: "Text Layer",
    description:
      "Renders dynamic or static text with customizable typography, alignment, and wrapping.",
    docsPage: `${env.NEXT_PUBLIC_DOCS_LINK}/image-generation/layers/text-layer-overview`,
  },
  defaultFieldName: "text",
  getVisual: () => ({ icon: TypeIcon, color: "#3b82f6" }),
  getSubtitle: (layer: Layer) => {
    if (layer.content) {
      return layer.content.length > 28
        ? layer.content.slice(0, 28) + "…"
        : layer.content;
    }
    return `${layer.font_size ?? 16}px text`;
  },
  presets: [
    {
      id: "text",
      section: "Elements",
      title: "Text",
      description: "Static or dynamic {{variable}} text.",
      icon: TypeIcon,
      color: "#3b82f6",
      create: ({ x, y }) => ({
        name: "Text",
        type: "text",
        x,
        y,
        width: 260,
        height: 48,
        content: "New Text",
        font_size: 24,
        font_weight: "bold",
        color: "#ffffff",
        text_align: "left",
      }),
    },
  ],
  CanvasComponent: TextCanvas,
  SettingsComponent: TextSettings,
  AdvancedSettingsComponent: TextAdvancedSettings,
};
