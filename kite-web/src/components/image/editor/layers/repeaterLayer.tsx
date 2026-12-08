import React from "react";
import { ListOrderedIcon } from "lucide-react";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { resolveValue } from "@/lib/image/interpolate";
import { Layer } from "@/lib/types/image.gen";
import { VariableFieldInput } from "./sharedControls";
import {
  LayerDefinition,
  LayerInspectorProps,
  LayerRenderProps,
} from "./types";

function RepeaterCanvas({ layer, sampleData }: LayerRenderProps) {
  const expr = layer.items_expression || "items";
  const itemsVal = resolveValue(expr, sampleData);
  const itemsList: any[] = Array.isArray(itemsVal) ? itemsVal : [1, 2, 3];
  const limit = layer.max_items || 5;
  const visibleItems = itemsList.slice(0, limit);
  const tpl: any = layer.item_template || {
    show_rank: true,
    name_field: "username",
    score_field: "xp",
    row_background_color: "#2b2d31",
    border_radius: 8,
  };

  return (
    <div
      className="w-full h-full flex pointer-events-none"
      style={{
        flexDirection: layer.direction === "horizontal" ? "row" : "column",
        gap: `${layer.gap || 8}px`,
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
          ? String(itemContext[tpl.name_field] || `User ${idx + 1}`)
          : `User ${idx + 1}`;
        const score = tpl.score_field
          ? String(itemContext[tpl.score_field] || `${(5 - idx) * 100}`)
          : "";

        return (
          <div
            key={idx}
            className="flex items-center justify-between px-3 shrink-0"
            style={{
              height: `${layer.item_height || 40}px`,
              backgroundColor: tpl.row_background_color || "#2b2d31",
              borderRadius: `${tpl.border_radius || 8}px`,
            }}
          >
            <div className="flex items-center space-x-2">
              {tpl.show_rank && (
                <span
                  className="font-bold text-xs"
                  style={{
                    color: tpl.rank_color || "#949ba4",
                    fontFamily: layer.font_family || "inherit",
                  }}
                >
                  #{idx + 1}
                </span>
              )}
              <span
                className="text-xs font-medium"
                style={{
                  color: tpl.name_color || "#ffffff",
                  fontFamily: layer.font_family || "inherit",
                }}
              >
                {name}
              </span>
            </div>
            {score && (
              <span
                className="text-xs font-semibold"
                style={{
                  color: tpl.score_color || "#5865F2",
                  fontFamily: layer.font_family || "inherit",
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
  return (
    <div className="space-y-4 pt-3 border-t border-border/50">
      <div className="space-y-1.5">
        <Label className="text-xs text-muted-foreground">
          List Data Variable
        </Label>
        <VariableFieldInput
          value={layer.items_expression || "leaderboard"}
          onChange={(items_expression) => onUpdate({ items_expression })}
          defaultVarName="leaderboard"
          placeholder="e.g. {{leaderboard}}"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">Max Rows</Label>
          <NumberInput
            min={1}
            max={50}
            value={layer.max_items || 5}
            onChange={(val) => onUpdate({ max_items: val })}
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs text-muted-foreground">
            Row Spacing (px)
          </Label>
          <NumberInput
            min={0}
            max={100}
            value={layer.gap || 6}
            onChange={(val) => onUpdate({ gap: val })}
          />
        </div>
      </div>
    </div>
  );
}

export const repeaterLayerDefinition: LayerDefinition = {
  type: "repeater",
  meta: {
    title: "Repeater Layer",
    description:
      "Dynamically repeats items or leaderboard rows from array data.",
    docsPage: "https://docs.kitebot.io/image-generation/layers#repeater",
  },
  defaultFieldName: "items",
  getVisual: () => ({ icon: ListOrderedIcon, color: "#06b6d4" }),
  getSubtitle: (layer: Layer) =>
    `${layer.items_expression || "List"} • ${layer.max_items || 5} items`,
  presets: [
    {
      id: "repeater",
      section: "Components & Dynamic",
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
        height: 160,
        items_expression: "leaderboard",
        max_items: 5,
        gap: 8,
      }),
    },
  ],
  CanvasComponent: RepeaterCanvas,
  SettingsComponent: RepeaterSettings,
};
