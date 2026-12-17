import React from "react";
import env from "@/lib/env/client";
import { ListOrderedIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { resolveEditorFontFamily } from "@/lib/image/editorFonts";
import { resolveValue } from "@/lib/image/interpolate";
import { DEFAULT_PLACEHOLDER_PHOTO } from "@/lib/image/state";
import { Layer, RepeaterTemplate } from "@/lib/types/image.gen";
import { ColorInput } from "../ColorPicker";
import {
  CornerRadiusControl,
  FontSelect,
  VariableFieldInput,
} from "./sharedControls";
import {
  LayerDefinition,
  LayerInspectorProps,
  LayerRenderProps,
} from "./types";

const DEFAULT_ITEM_TEMPLATE: RepeaterTemplate = {
  show_rank: true,
  rank_color: "#f59e0b",
  show_avatar: true,
  avatar_field: "avatar",
  name_field: "name",
  name_color: "#ffffff",
  score_field: "score",
  score_color: "#5865F2",
  row_background_color: "#2b2d31",
  alternate_row_color: "#232428",
  border_radius: 8,
};

function mergeItemTemplate(tpl?: RepeaterTemplate): RepeaterTemplate {
  return {
    ...DEFAULT_ITEM_TEMPLATE,
    ...(tpl || {}),
  };
}

function isValidAvatarUrl(raw: string): boolean {
  const s = raw.trim();
  return (
    s.startsWith("http://") ||
    s.startsWith("https://") ||
    s.startsWith("data:") ||
    s.startsWith("blob:") ||
    s.startsWith("/")
  );
}

function RepeaterCanvas({ layer, sampleData, resolveColor }: LayerRenderProps) {
  const expr = layer.items_expression || "items";
  const rawItemsVal = resolveValue(expr, sampleData);
  let itemsVal: any = rawItemsVal;
  if (typeof rawItemsVal === "string" && rawItemsVal.trim().startsWith("[")) {
    try {
      itemsVal = JSON.parse(rawItemsVal);
    } catch {
      itemsVal = null;
    }
  }
  const itemsList: any[] = Array.isArray(itemsVal) ? itemsVal : [1, 2, 3];
  const limit = layer.max_items || 5;
  const visibleItems = itemsList.slice(0, limit);
  const tpl = mergeItemTemplate(layer.item_template);
  const fontSize = layer.font_size || 12;
  const fontFamily = resolveEditorFontFamily(layer.font_family);
  const fontWeight = layer.font_weight || "bold";
  const gap = layer.gap ?? 8;
  const isHorizontal = layer.direction === "horizontal";
  const itemWidthStyle =
    isHorizontal && visibleItems.length > 1
      ? `${Math.max(
          24,
          (layer.width - gap * (visibleItems.length - 1)) / visibleItems.length
        )}px`
      : "100%";

  return (
    <div
      className="w-full h-full flex pointer-events-none"
      style={{
        flexDirection: isHorizontal ? "row" : "column",
        gap: `${gap}px`,
      }}
    >
      {visibleItems.map((item, idx) => {
        const itemContext =
          typeof item === "object" && item !== null
            ? {
                ...sampleData,
                ...item,
                rank: idx + 1,
                index: idx + 1,
              }
            : { ...sampleData, rank: idx + 1, index: idx + 1 };

        const name = tpl.name_field
          ? String(itemContext[tpl.name_field] ?? `User ${idx + 1}`)
          : `User ${idx + 1}`;
        const score = tpl.score_field
          ? String(itemContext[tpl.score_field] ?? `${(5 - idx) * 100}`)
          : "";
        const rawAvatar =
          tpl.avatar_field && itemContext[tpl.avatar_field] != null
            ? String(itemContext[tpl.avatar_field])
            : "";
        const avatarUrl = isValidAvatarUrl(rawAvatar)
          ? rawAvatar
          : DEFAULT_PLACEHOLDER_PHOTO;

        const rowBgRaw =
          idx % 2 === 1 && tpl.alternate_row_color
            ? tpl.alternate_row_color
            : tpl.row_background_color || "#2b2d31";

        return (
          <div
            key={idx}
            className="flex items-center justify-between px-3 shrink-0"
            style={{
              width: itemWidthStyle,
              height: `${layer.item_height || 40}px`,
              backgroundColor: resolveColor(rowBgRaw, "#2b2d31"),
              borderRadius: `${tpl.border_radius ?? 8}px`,
            }}
          >
            <div className="flex items-center space-x-2 min-w-0">
              {tpl.show_rank && (
                <span
                  className="flex-none"
                  style={{
                    color: resolveColor(tpl.rank_color, "#949ba4"),
                    fontFamily,
                    fontSize: `${fontSize}px`,
                    fontWeight,
                  }}
                >
                  #{idx + 1}
                </span>
              )}
              {tpl.show_avatar && (
                <img
                  src={avatarUrl}
                  alt={name}
                  className="w-7 h-7 rounded-full object-cover flex-none"
                  draggable={false}
                />
              )}
              <span
                className="truncate"
                style={{
                  color: resolveColor(tpl.name_color, "#ffffff"),
                  fontFamily,
                  fontSize: `${fontSize}px`,
                  fontWeight,
                }}
              >
                {name}
              </span>
            </div>
            {score && (
              <span
                className="flex-none ml-2"
                style={{
                  color: resolveColor(tpl.score_color, "#5865F2"),
                  fontFamily,
                  fontSize: `${fontSize}px`,
                  fontWeight,
                }}
              >
                {score}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

function RepeaterSettings({ layer, onUpdate }: LayerInspectorProps) {
  const tpl = mergeItemTemplate(layer.item_template);
  const updateTpl = (patch: Partial<RepeaterTemplate>) =>
    onUpdate({ item_template: { ...tpl, ...patch } });
  const direction =
    layer.direction === "horizontal" ? "horizontal" : "vertical";
  const normalizedWeight =
    layer.font_weight === "normal" || layer.font_weight === "400"
      ? "normal"
      : "bold";

  return (
    <div className="space-y-4 pt-3 border-t border-border/50">
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">
          List Data Variable
        </Label>
        <VariableFieldInput
          value={layer.items_expression || ""}
          onChange={(items_expression) => onUpdate({ items_expression })}
          defaultVarName="leaderboard"
          placeholder="e.g. {{leaderboard}}"
        />
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Direction</Label>
        <div className="grid grid-cols-2 gap-1.5">
          <Button
            type="button"
            variant={direction === "vertical" ? "secondary" : "outline"}
            size="sm"
            className="h-8 text-xs"
            onClick={() => onUpdate({ direction: "vertical" })}
          >
            Vertical
          </Button>
          <Button
            type="button"
            variant={direction === "horizontal" ? "secondary" : "outline"}
            size="sm"
            className="h-8 text-xs"
            onClick={() => onUpdate({ direction: "horizontal" })}
          >
            Horizontal
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Max Rows</Label>
          <NumberInput
            min={1}
            max={25}
            value={layer.max_items || 5}
            onChange={(val) => onUpdate({ max_items: val })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">
            Row height (px)
          </Label>
          <NumberInput
            min={20}
            max={200}
            value={layer.item_height || 40}
            onChange={(val) => onUpdate({ item_height: val })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Gap (px)</Label>
          <NumberInput
            min={0}
            max={100}
            value={layer.gap ?? 8}
            onChange={(val) => onUpdate({ gap: val })}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">Font</Label>
        <FontSelect
          value={layer.font_family || "Inter"}
          onChange={(font_family) => onUpdate({ font_family })}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">
            Font size (px)
          </Label>
          <NumberInput
            min={8}
            max={48}
            value={layer.font_size || 12}
            onChange={(font_size) => onUpdate({ font_size })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Font weight</Label>
          <Select
            value={normalizedWeight}
            onValueChange={(font_weight) => onUpdate({ font_weight })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="normal">Regular</SelectItem>
              <SelectItem value="bold">Bold</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="space-y-2 p-3 rounded-lg border border-border/50 bg-muted/20">
        <Label className="text-xs font-medium text-foreground block">
          Item field mapping
        </Label>
        <div className="grid grid-cols-3 gap-2">
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Name</Label>
            <Input
              value={tpl.name_field ?? ""}
              onChange={(e) => updateTpl({ name_field: e.target.value })}
              className="h-8 text-xs font-mono"
              placeholder="name"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Score</Label>
            <Input
              value={tpl.score_field ?? ""}
              onChange={(e) => updateTpl({ score_field: e.target.value })}
              className="h-8 text-xs font-mono"
              placeholder="score"
            />
          </div>
          <div className="space-y-1">
            <Label className="text-[11px] text-muted-foreground">Avatar</Label>
            <Input
              value={tpl.avatar_field ?? ""}
              onChange={(e) => updateTpl({ avatar_field: e.target.value })}
              className="h-8 text-xs font-mono"
              placeholder="avatar"
            />
          </div>
        </div>
      </div>

      <div className="space-y-2.5 p-3 rounded-lg border border-border/50 bg-muted/20">
        <div className="flex items-center justify-between">
          <Label className="text-xs font-medium text-foreground">
            Show Rank Number
          </Label>
          <Switch
            checked={tpl.show_rank}
            onCheckedChange={(checked) => updateTpl({ show_rank: checked })}
          />
        </div>
        <div className="flex items-center justify-between">
          <Label className="text-xs font-medium text-foreground">
            Show User Avatar
          </Label>
          <Switch
            checked={tpl.show_avatar}
            onCheckedChange={(checked) => updateTpl({ show_avatar: checked })}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">
            Row background
          </Label>
          <ColorInput
            value={tpl.row_background_color || "#2b2d31"}
            onChange={(row_background_color) =>
              updateTpl({ row_background_color })
            }
            placeholder="#2b2d31"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">
            Alternate row background
          </Label>
          <ColorInput
            value={tpl.alternate_row_color || "#232428"}
            onChange={(alternate_row_color) =>
              updateTpl({ alternate_row_color })
            }
            placeholder="#232428"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Name Color</Label>
          <ColorInput
            value={tpl.name_color || "#ffffff"}
            onChange={(name_color) => updateTpl({ name_color })}
            placeholder="#ffffff"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Score Color</Label>
          <ColorInput
            value={tpl.score_color || "#5865F2"}
            onChange={(score_color) => updateTpl({ score_color })}
            placeholder="#5865F2"
          />
        </div>
        {tpl.show_rank && (
          <div className="space-y-1.5 col-span-2">
            <Label className="text-xs text-muted-foreground">Rank Color</Label>
            <ColorInput
              value={tpl.rank_color || "#f59e0b"}
              onChange={(rank_color) => updateTpl({ rank_color })}
              placeholder="#f59e0b"
            />
          </div>
        )}
      </div>

      <CornerRadiusControl
        value={tpl.border_radius ?? 8}
        onChange={(border_radius) => updateTpl({ border_radius })}
        max={40}
      />
    </div>
  );
}

export const repeaterLayerDefinition: LayerDefinition = {
  type: "repeater",
  meta: {
    title: "Repeater Layer",
    description:
      "Dynamically repeats items or leaderboard rows from array data.",
    docsPage: `${env.NEXT_PUBLIC_DOCS_LINK}/reference/image-templates#repeater`,
  },
  defaultFieldName: "items",
  getVisual: () => ({ icon: ListOrderedIcon, color: "#06b6d4" }),
  getSubtitle: (layer: Layer) =>
    `${layer.items_expression || "List"} • ${layer.max_items || 5} items`,
  presets: [
    {
      id: "repeater",
      section: "Dynamic Components",
      title: "Leaderboard List",
      description: "Repeating rows bound to a list variable.",
      icon: ListOrderedIcon,
      color: "#06b6d4",
      create: ({ x, y }) => ({
        name: "Leaderboard List",
        type: "repeater",
        x,
        y,
        width: 420,
        height: 240,
        items_expression: "{{leaderboard}}",
        max_items: 5,
        item_height: 44,
        gap: 8,
        direction: "vertical",
        item_template: { ...DEFAULT_ITEM_TEMPLATE },
      }),
    },
  ],
  CanvasComponent: RepeaterCanvas,
  SettingsComponent: RepeaterSettings,
};
