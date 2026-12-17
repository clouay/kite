import React, { useCallback, useState } from "react";
import {
  BoxIcon,
  LayersIcon,
  LayoutTemplateIcon,
  LucideIcon,
  PenToolIcon,
  SlidersHorizontalIcon,
} from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useImageEditorStore } from "@/lib/image/state";
import { cn } from "@/lib/utils";
import { ColorPanelDock, ColorPanelProvider } from "./ColorPanel";
import ImageDrawPopout from "./ImageDrawPopout";
import { AddLayerTab } from "./menu/AddLayerPanel";
import { CanvasProperties, SettingsTab } from "./menu/CanvasSettingsPanel";
import { LayerProperties } from "./menu/LayerInspectorPanel";
import { LayersTab } from "./menu/LayersPanel";
import { MultiSelectionProperties } from "./menu/MultiSelectionPanel";
import { TemplatesTab } from "./menu/PresetsPanel";

export {
  AddLayerTab,
  CanvasProperties,
  LayerProperties,
  LayersTab,
  MultiSelectionProperties,
  SettingsTab,
  TemplatesTab,
};

export type ImageMenuTab = "layers" | "add" | "templates" | "settings";

interface Props {
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  activeTab?: ImageMenuTab;
  onTabChange?: (tab: ImageMenuTab) => void;
  forceAdvancedOpen?: boolean;
}

export default function ImageMenu({
  selectedLayerId,
  onSelectLayer,
  activeTab,
  onTabChange,
  forceAdvancedOpen,
}: Props) {
  const [internalTab, setInternalTab] = useState<ImageMenuTab>("layers");
  const tab = activeTab ?? internalTab;

  const setTab = useCallback(
    (newTab: ImageMenuTab) => {
      if (activeTab === undefined) {
        setInternalTab(newTab);
      }
      onTabChange?.(newTab);
    },
    [activeTab, onTabChange]
  );

  const drawActive = useImageEditorStore((s) => s.drawSession.active);
  const startDrawMode = useImageEditorStore((s) => s.startDrawMode);
  const commitDrawSession = useImageEditorStore((s) => s.commitDrawSession);
  const selectedLayerIds = useImageEditorStore((s) => s.selectedLayerIds);

  const effectiveRailTab: ImageMenuTab | "draw" = drawActive
    ? "draw"
    : selectedLayerId === "canvas"
    ? "settings"
    : tab;

  const wrappedSetTab = useCallback(
    (newTab: ImageMenuTab) => {
      commitDrawSession();
      setTab(newTab);
      onSelectLayer(null);
    },
    [onSelectLayer, setTab, commitDrawSession]
  );

  return (
    <div className="hidden md:flex flex-none h-full min-h-0 overflow-hidden">
      <div className="flex-none flex flex-col justify-between bg-muted/50 h-full">
        <div className="flex-none flex flex-col items-center gap-1">
          <MenuTab
            id="layers"
            icon={LayersIcon}
            title="Layers"
            tab={effectiveRailTab}
            setTab={wrappedSetTab}
          />
          <MenuTab
            id="add"
            icon={BoxIcon}
            title="Add Layer"
            tab={effectiveRailTab}
            setTab={wrappedSetTab}
          />
          <MenuTab
            id="templates"
            icon={LayoutTemplateIcon}
            title="Starter Templates"
            tab={effectiveRailTab}
            setTab={wrappedSetTab}
          />
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                className={cn(
                  "p-3 cursor-pointer",
                  effectiveRailTab === "draw"
                    ? "text-foreground bg-background/50 border-l-[3px] border-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-background/20"
                )}
                onClick={() => {
                  if (drawActive) {
                    commitDrawSession();
                  } else {
                    startDrawMode({
                      targetLayerId: null,
                      tool: "draw",
                    });
                  }
                }}
                role="button"
              >
                <div className="relative">
                  <PenToolIcon className="size-8" />
                </div>
              </div>
            </TooltipTrigger>
            <TooltipContent side="right">Draw</TooltipContent>
          </Tooltip>
        </div>
        <div className="flex-none flex flex-col items-center gap-1">
          <MenuTab
            id="settings"
            icon={SlidersHorizontalIcon}
            title="Canvas Settings"
            tab={effectiveRailTab}
            setTab={wrappedSetTab}
          />
        </div>
      </div>

      <ColorPanelProvider selectedLayerId={selectedLayerId} tab={tab}>
        <div className="flex-none relative flex flex-col w-96 h-full min-h-0 overflow-hidden bg-muted/30">
          {drawActive ? (
            <ImageDrawPopout variant="sidebar" />
          ) : (
            <>
              <div className="relative flex-1 min-h-0 w-full overflow-hidden">
                {tab === "layers" && (
                  <LayersTab
                    onSelectLayer={onSelectLayer}
                    onSwitchToAdd={() => setTab("add")}
                    onSwitchToSettings={() => setTab("settings")}
                  />
                )}
                {tab === "add" && <AddLayerTab onSelectLayer={onSelectLayer} />}
                {tab === "templates" && <TemplatesTab />}
                {tab === "settings" && (
                  <SettingsTab forceAdvancedOpen={forceAdvancedOpen} />
                )}

                {selectedLayerIds.length > 1 ? (
                  <MultiSelectionProperties
                    ids={selectedLayerIds}
                    onClose={() => onSelectLayer(null)}
                  />
                ) : (
                  selectedLayerId &&
                  !(selectedLayerId === "canvas" && tab === "settings") &&
                  (selectedLayerId === "canvas" ? (
                    <CanvasProperties
                      onClose={() => onSelectLayer(null)}
                      forceAdvancedOpen={forceAdvancedOpen}
                    />
                  ) : (
                    <LayerProperties
                      layerId={selectedLayerId}
                      onClose={() => onSelectLayer(null)}
                      forceAdvancedOpen={forceAdvancedOpen}
                    />
                  ))
                )}
              </div>

              <ColorPanelDock />
            </>
          )}
        </div>
      </ColorPanelProvider>
    </div>
  );
}

function MenuTab({
  id,
  icon: Icon,
  title,
  tab,
  setTab,
}: {
  id: ImageMenuTab;
  icon: LucideIcon;
  title: string;
  tab: ImageMenuTab | "draw";
  setTab: (tab: ImageMenuTab) => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          className={cn(
            "p-3 cursor-pointer",
            tab === id
              ? "text-foreground bg-background/50 border-l-[3px] border-primary"
              : "text-muted-foreground hover:text-foreground hover:bg-background/20"
          )}
          onClick={() => setTab(id)}
          role="button"
        >
          <div className="relative">
            <Icon className="size-8" />
          </div>
        </div>
      </TooltipTrigger>
      <TooltipContent side="right">{title}</TooltipContent>
    </Tooltip>
  );
}
