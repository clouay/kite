import React from "react";
import { BracesIcon, TypeIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { NumberInput } from "@/components/ui/number-input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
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

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">
          Alignment &amp; Anchor
        </Label>
        <div className="flex items-center gap-3">
          <div className="grid grid-cols-3 gap-1 p-1 bg-muted/40 rounded-md border border-border/50 shrink-0">
            {[
              { h: "left", v: "top", label: "Top Left", arrow: "↖" },
              { h: "center", v: "top", label: "Top Middle", arrow: "↑" },
              { h: "right", v: "top", label: "Top Right", arrow: "↗" },
              { h: "left", v: "middle", label: "Middle Left", arrow: "←" },
              { h: "center", v: "middle", label: "Center", arrow: "•" },
              { h: "right", v: "middle", label: "Middle Right", arrow: "→" },
              { h: "left", v: "bottom", label: "Bottom Left", arrow: "↙" },
              { h: "center", v: "bottom", label: "Bottom Middle", arrow: "↓" },
              { h: "right", v: "bottom", label: "Bottom Right", arrow: "↘" },
            ].map((pos) => {
              const isSelected = hAlign === pos.h && vAlign === pos.v;
              return (
                <button
                  key={`${pos.v}-${pos.h}`}
                  type="button"
                  title={pos.label}
                  onClick={() =>
                    onUpdate({ text_align: pos.h, vertical_align: pos.v })
                  }
                  className={cn(
                    "w-7 h-7 rounded flex items-center justify-center text-xs transition-colors",
                    isSelected
                      ? "bg-primary text-primary-foreground font-bold shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  )}
                >
                  {pos.arrow}
                </button>
              );
            })}
          </div>

          <div className="flex-1 space-y-1">
            <Select
              value={`${vAlign}-${hAlign}`}
              onValueChange={(val) => {
                const [v, h] = val.split("-");
                onUpdate({ text_align: h, vertical_align: v });
              }}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="top-left">Top Left</SelectItem>
                <SelectItem value="top-center">Top Middle</SelectItem>
                <SelectItem value="top-right">Top Right</SelectItem>
                <SelectItem value="middle-left">Middle Left</SelectItem>
                <SelectItem value="middle-center">Center</SelectItem>
                <SelectItem value="middle-right">Middle Right</SelectItem>
                <SelectItem value="bottom-left">Bottom Left</SelectItem>
                <SelectItem value="bottom-center">Bottom Middle</SelectItem>
                <SelectItem value="bottom-right">Bottom Right</SelectItem>
              </SelectContent>
            </Select>
            <div className="text-[11px] text-muted-foreground">
              Wrapped text aligns to position
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between">
          <div>
            <Label className="text-xs font-medium text-foreground">
              Auto-shrink text
            </Label>
            <div className="text-[11px] text-muted-foreground">
              Scales down font size if text overflows width
            </div>
          </div>
          <Switch
            checked={!!layer.auto_fit}
            onCheckedChange={(checked) => onUpdate({ auto_fit: checked })}
          />
        </div>

        <div className="flex items-center justify-between">
          <div>
            <Label className="text-xs font-medium text-foreground">
              Truncate with ellipsis
            </Label>
            <div className="text-[11px] text-muted-foreground">
              Cuts off overflow with ... on a single line
            </div>
          </div>
          <Switch
            checked={!!layer.truncate}
            onCheckedChange={(checked) => onUpdate({ truncate: checked })}
          />
        </div>
      </div>
    </div>
  );
}

function TextAdvancedSettings({ layer, onUpdate }: LayerInspectorProps) {
  return (
    <div className="space-y-3">
      <TextOutlineControls layer={layer} onUpdate={onUpdate} />
      <ShadowControls layer={layer} onUpdate={onUpdate} />

      <div className="grid grid-cols-2 gap-3 pt-2">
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
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Style</Label>
          <Select
            value={layer.font_style || "normal"}
            onValueChange={(val: any) => onUpdate({ font_style: val })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Normal</SelectItem>
              <SelectItem value="italic">Italic</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">
            Case Transform
          </Label>
          <Select
            value={layer.text_transform || "none"}
            onValueChange={(val: any) => onUpdate({ text_transform: val })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Default</SelectItem>
              <SelectItem value="uppercase">UPPERCASE</SelectItem>
              <SelectItem value="lowercase">lowercase</SelectItem>
            </SelectContent>
          </Select>
        </div>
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
    docsPage: "https://docs.kitebot.io/image-generation/layers#text",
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
      section: "Core Elements",
      title: "Text",
      description: "Heading, label, or dynamic text.",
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
    {
      id: "dynamic_text",
      section: "Components & Dynamic",
      title: "Auto-Fit Text",
      description: "Placeholder text that shrinks to fit.",
      icon: BracesIcon,
      color: "#5865F2",
      create: ({ x, y }) => ({
        name: "Dynamic Text",
        type: "text",
        x,
        y,
        width: 280,
        height: 48,
        content: "{{user.username}}",
        font_size: 24,
        font_weight: "bold",
        color: "#5865F2",
        text_align: "left",
        auto_fit: true,
      }),
    },
  ],
  CanvasComponent: TextCanvas,
  SettingsComponent: TextSettings,
  AdvancedSettingsComponent: TextAdvancedSettings,
};
