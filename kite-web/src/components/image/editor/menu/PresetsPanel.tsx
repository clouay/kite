import React from "react";
import { LayoutTemplateIcon } from "lucide-react";
import { toast } from "sonner";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TEMPLATE_PRESETS } from "@/lib/image/presets";
import { useImageEditorStore } from "@/lib/image/state";

export function TemplatesTab({
  hideHeader = false,
  onApply,
}: {
  hideHeader?: boolean;
  onApply?: () => void;
} = {}) {
  const applyPreset = useImageEditorStore((s) => s.applyPreset);
  const hasLayers = useImageEditorStore(
    (s) => s.template.data.layers.length > 0
  );

  const handleApplyPreset = (presetId: string) => {
    const preset = TEMPLATE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    applyPreset(preset);
    toast.success(`Applied "${preset.name}" template`, {
      action: {
        label: "Undo",
        onClick: () => useImageEditorStore.getState().undo(),
      },
    });
    onApply?.();
  };

  return (
    <div className="w-full h-full flex flex-col min-h-0 overflow-hidden">
      {!hideHeader && (
        <div className="p-5 flex-none">
          <div className="text-xl font-bold text-foreground mb-2">
            Starter Templates
          </div>
          <div className="text-muted-foreground">
            Replace the current canvas with a pre-built layout.
          </div>
        </div>
      )}

      <ScrollArea className="flex-1 min-h-0 mr-1">
        <div className="space-y-2 pl-3 pr-2 pb-5">
          {TEMPLATE_PRESETS.map((preset) => {
            const card = (
              <div
                onClick={
                  hasLayers ? undefined : () => handleApplyPreset(preset.id)
                }
                className="p-2 hover:bg-muted rounded-md select-none cursor-pointer"
              >
                <div className="flex items-start space-x-3">
                  <div
                    className="rounded-md w-8 h-8 flex justify-center items-center flex-none"
                    style={{ backgroundColor: "#5865F2" }}
                  >
                    <LayoutTemplateIcon className="h-5 w-5 text-white" />
                  </div>
                  <div className="overflow-hidden flex-1">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="font-medium text-foreground leading-5 truncate">
                        {preset.name}
                      </div>
                      <span className="text-xs text-muted-foreground font-mono flex-none">
                        {preset.width}×{preset.height}
                      </span>
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {preset.description}
                    </div>
                  </div>
                </div>
              </div>
            );

            return hasLayers ? (
              <ConfirmDialog
                key={preset.id}
                title="Replace current canvas?"
                description={`Applying "${preset.name}" will replace all existing layers on your canvas. You can still undo this action.`}
                onConfirm={() => handleApplyPreset(preset.id)}
              >
                {card}
              </ConfirmDialog>
            ) : (
              <React.Fragment key={preset.id}>{card}</React.Fragment>
            );
          })}
        </div>
      </ScrollArea>
    </div>
  );
}
