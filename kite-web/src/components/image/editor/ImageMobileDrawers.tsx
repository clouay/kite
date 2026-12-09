import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { IMAGE_EDITOR_BETA } from "@/lib/image/beta";
import { XIcon } from "lucide-react";
import {
  AddLayerTab,
  CanvasProperties,
  LayerProperties,
  LayersTab,
  SettingsTab,
  TemplatesTab,
} from "./ImageMenu";
import ImageDrawPopout from "./ImageDrawPopout";

function DrawerHeaderRow({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="flex items-center justify-between px-4 py-3 border-b border-border/60 flex-none">
      <DrawerTitle className="text-base font-semibold text-foreground">
        {title}
      </DrawerTitle>
      <DrawerDescription className="sr-only">{description}</DrawerDescription>
      <DrawerClose asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-8 rounded-full text-muted-foreground hover:text-foreground"
        >
          <XIcon className="size-4" />
          <span className="sr-only">Close</span>
        </Button>
      </DrawerClose>
    </div>
  );
}

const DRAWER_CONTENT_CLASS =
  "max-h-[85dvh] h-[85dvh] flex flex-col after:content-[''] after:absolute after:top-full after:left-0 after:right-0 after:h-96 after:bg-background";

export function ImageLayersDrawer({
  open,
  onOpenChange,
  onSelectLayer,
  onSwitchToAdd,
  onSwitchToSettings,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectLayer: (id: string) => void;
  onSwitchToAdd: () => void;
  onSwitchToSettings: () => void;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className={DRAWER_CONTENT_CLASS}>
        <DrawerHeaderRow
          title="Layers"
          description="Manage, reorder, toggle visibility, or edit canvas layers."
        />
        <div className="flex-1 min-h-0 overflow-hidden">
          <LayersTab
            hideHeader
            onSelectLayer={onSelectLayer}
            onSwitchToAdd={onSwitchToAdd}
            onSwitchToSettings={onSwitchToSettings}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export function ImageAddLayerDrawer({
  open,
  onOpenChange,
  onLayerAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLayerAdded: (id: string) => void;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className={DRAWER_CONTENT_CLASS}>
        <DrawerHeaderRow
          title="Add Layer"
          description="Choose a layer element to place on your canvas."
        />
        <div className="flex-1 min-h-0 overflow-hidden">
          <AddLayerTab
            hideHeader
            onSelectLayer={(id) => {
              onLayerAdded(id);
              onOpenChange(false);
            }}
            onStartDraw={() => onOpenChange(false)}
          />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export function ImagePropertiesDrawer({
  selectedLayerId,
  open,
  onOpenChange,
}: {
  selectedLayerId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  if (!selectedLayerId) return null;
  const isCanvas = selectedLayerId === "canvas";

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className={DRAWER_CONTENT_CLASS}>
        <DrawerHeaderRow
          title={isCanvas ? "Canvas Settings" : "Layer Settings"}
          description={
            isCanvas
              ? "Configure canvas dimensions, rounding, and preview data."
              : "Configure settings for the selected layer."
          }
        />
        <div className="flex-1 min-h-0 overflow-hidden">
          {isCanvas ? (
            <CanvasProperties
              hideHeader
              className="relative w-full h-full bg-background flex flex-col min-h-0 overflow-hidden"
              onClose={() => onOpenChange(false)}
            />
          ) : (
            <LayerProperties
              layerId={selectedLayerId}
              hideHeader
              className="relative w-full h-full bg-background flex flex-col min-h-0 overflow-hidden"
              onClose={() => onOpenChange(false)}
            />
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export function ImageTemplatesDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className={DRAWER_CONTENT_CLASS}>
        <DrawerHeaderRow
          title="Starter Templates"
          description="Replace the current canvas with a pre-built layout."
        />
        <div className="flex-1 min-h-0 overflow-hidden">
          <TemplatesTab hideHeader onApply={() => onOpenChange(false)} />
        </div>
      </DrawerContent>
    </Drawer>
  );
}

export function ImageSettingsDrawer({
  open,
  onOpenChange,
  onOpenOnboarding,
  onOpenBetaNotice,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenOnboarding?: () => void;
  onOpenBetaNotice?: () => void;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className={DRAWER_CONTENT_CLASS}>
        <DrawerHeaderRow
          title="Canvas Settings"
          description="Configure canvas dimensions, rounding, and preview data."
        />
        <div className="flex-1 min-h-0 overflow-hidden">
          <SettingsTab hideHeader />
        </div>
        {(onOpenOnboarding || (IMAGE_EDITOR_BETA && onOpenBetaNotice)) && (
          <div className="px-4 py-3 border-t border-border/60 flex-none flex flex-col gap-2">
            {onOpenOnboarding && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                onClick={onOpenOnboarding}
              >
                Editor walkthrough
              </Button>
            )}
            {IMAGE_EDITOR_BETA && onOpenBetaNotice && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="w-full text-muted-foreground"
                onClick={onOpenBetaNotice}
              >
                Beta status
              </Button>
            )}
          </div>
        )}
      </DrawerContent>
    </Drawer>
  );
}

export function ImageDrawToolsDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className={DRAWER_CONTENT_CLASS}>
        <DrawerHeaderRow
          title="Draw Tools"
          description="Choose brush, color, stroke weight, and drawing options."
        />
        <div className="flex-1 min-h-0 overflow-hidden">
          <ImageDrawPopout variant="drawer" />
        </div>
      </DrawerContent>
    </Drawer>
  );
}
