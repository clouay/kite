import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CopyIcon,
  CopyPlusIcon,
  EyeIcon,
  EyeOffIcon,
  FolderIcon,
  HelpCircleIcon,
  LockIcon,
  Trash2Icon,
  UnlockIcon,
  XIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NumberInput } from "@/components/ui/number-input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  resolvePreviewSampleData,
  useImageEditorStore,
} from "@/lib/image/state";
import { Layer, LayerGroup } from "@/lib/types/image.gen";
import { cn } from "@/lib/utils";
import {
  TransformControls,
  VariableFieldInput,
  getLayerDefinition,
  getLayerMeta,
} from "../layers";

export function LayerProperties({
  layerId,
  onClose,
  className,
  hideHeader = false,
  forceAdvancedOpen,
}: {
  layerId: string;
  onClose: () => void;
  className?: string;
  hideHeader?: boolean;
  forceAdvancedOpen?: boolean;
}) {
  const template = useImageEditorStore((s) => s.template);
  const updateLayer = useImageEditorStore((s) => s.updateLayer);
  const removeLayer = useImageEditorStore((s) => s.removeLayer);
  const duplicateLayer = useImageEditorStore((s) => s.duplicateLayer);
  const renameLayerId = useImageEditorStore((s) => s.renameLayerId);
  const selectGroup = useImageEditorStore((s) => s.selectGroup);
  const ungroupLayers = useImageEditorStore((s) => s.ungroupLayers);
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const layer = template.data.layers.find((l: Layer) => l.id === layerId);
  const [idDraft, setIdDraft] = useState(layer?.id ?? "");

  useEffect(() => {
    setIdDraft(layer?.id ?? "");
  }, [layer?.id]);

  useEffect(() => {
    if (forceAdvancedOpen) {
      setShowAdvanced(true);
    }
  }, [forceAdvancedOpen]);

  // Hooks run before the early return so React sees consistent hook calls.
  const resolvedSampleData = useMemo(
    () => resolvePreviewSampleData(template.data.layers, template.sample_data),
    [template.data.layers, template.sample_data]
  );

  if (!layer) return null;

  const commitRenameId = () => {
    const newId = idDraft.trim().replace(/\s+/g, "_");
    if (!newId || newId === layer.id) {
      setIdDraft(layer.id);
      return;
    }
    renameLayerId(layer.id, newId);
  };

  const layerDef = getLayerDefinition(layer.type);
  const meta = getLayerMeta(layer.type);

  return (
    <div
      className={cn(
        "absolute top-0 left-0 w-96 h-full bg-background flex flex-col min-h-0 overflow-hidden z-20",
        className
      )}
    >
      <ScrollArea className="flex-1 min-h-0 w-full [&_[data-radix-scroll-area-viewport]]:overscroll-contain">
        <div className="p-5 space-y-5 pb-8">
          <div className="flex-none">
            {!hideHeader && (
              <div className="flex items-start justify-between mb-4">
                <div className="text-xl font-bold text-foreground">
                  Layer Settings
                </div>
                <XIcon
                  className="h-6 w-6 text-muted-foreground hover:text-foreground cursor-pointer"
                  onClick={onClose}
                />
              </div>
            )}

            <div className="mb-4">
              <div className="flex items-center gap-1.5 mb-1">
                <div className="text-lg font-bold text-foreground">
                  {meta.title}
                </div>
                {meta.docsPage && (
                  <a
                    href={meta.docsPage}
                    target="_blank"
                    rel="noreferrer"
                    title="View documentation"
                    className="inline-flex items-center"
                  >
                    <HelpCircleIcon className="h-4 w-4 text-muted-foreground hover:text-foreground transition-colors" />
                  </a>
                )}
              </div>
              <div className="text-sm text-muted-foreground leading-relaxed">
                {meta.description}
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-border/50">
            <div className="flex items-center space-x-2">
              <Input
                value={layer.name}
                onChange={(e) =>
                  updateLayer(layer.id, { name: e.target.value })
                }
                className="flex-1"
                placeholder="Layer name"
              />
              <Button
                variant="outline"
                size="icon"
                className="flex-none"
                onClick={() =>
                  updateLayer(layer.id, { visible: !layer.visible })
                }
                title={layer.visible ? "Hide layer" : "Show layer"}
              >
                {layer.visible ? (
                  <EyeIcon className="h-4 w-4" />
                ) : (
                  <EyeOffIcon className="h-4 w-4 text-muted-foreground" />
                )}
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="flex-none"
                onClick={() => updateLayer(layer.id, { locked: !layer.locked })}
                title={layer.locked ? "Unlock layer" : "Lock layer"}
              >
                {layer.locked ? (
                  <LockIcon className="h-4 w-4 text-amber-500" />
                ) : (
                  <UnlockIcon className="h-4 w-4" />
                )}
              </Button>
            </div>

            {layer.group_id &&
              (() => {
                const parentGroup = (template.data.groups || []).find(
                  (g: LayerGroup) => g.id === layer.group_id
                );
                if (!parentGroup) return null;
                return (
                  <div className="flex items-center justify-between gap-2 rounded-md border border-border/60 bg-muted/40 px-2.5 py-1.5">
                    <div className="flex items-center gap-1.5 min-w-0 text-xs text-muted-foreground">
                      <FolderIcon className="h-3.5 w-3.5 flex-none" />
                      <span className="truncate font-medium text-foreground">
                        {parentGroup.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 flex-none">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => selectGroup(parentGroup.id)}
                      >
                        Select
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                        onClick={() => ungroupLayers(parentGroup.id)}
                      >
                        Ungroup
                      </Button>
                    </div>
                  </div>
                );
              })()}

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">Opacity</Label>
                <span className="text-xs text-muted-foreground font-mono">
                  {Math.round((layer.opacity ?? 1) * 100)}%
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round((layer.opacity ?? 1) * 100)}
                  onPointerDown={beginAction}
                  onPointerUp={endAction}
                  onPointerCancel={endAction}
                  onChange={(e) => {
                    const pct = parseInt(e.target.value) || 0;
                    updateLayer(layer.id, { opacity: pct / 100 });
                  }}
                  className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
                />
                <NumberInput
                  min={0}
                  max={100}
                  value={Math.round((layer.opacity ?? 1) * 100)}
                  onChange={(val) =>
                    updateLayer(layer.id, { opacity: val / 100 })
                  }
                  className="w-16 h-8 text-xs font-mono text-center"
                />
              </div>
            </div>
          </div>

          {layerDef && (
            <div>
              <layerDef.SettingsComponent
                layer={layer}
                onUpdate={(data) => updateLayer(layer.id, data)}
                sampleData={resolvedSampleData}
              />
            </div>
          )}

          <div className="pt-3 border-t border-border/50">
            <TransformControls
              layer={layer}
              onUpdate={(data) => updateLayer(layer.id, data)}
            />
          </div>

          <Collapsible
            open={showAdvanced}
            onOpenChange={setShowAdvanced}
            className="pt-2 border-t border-border/50"
          >
            <div className="flex items-center space-x-2">
              <CollapsibleTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="space-x-2 -ml-2 font-medium"
                >
                  {showAdvanced ? (
                    <ChevronDownIcon className="h-4 w-4" />
                  ) : (
                    <ChevronRightIcon className="h-4 w-4" />
                  )}
                  <span>Advanced Settings</span>
                </Button>
              </CollapsibleTrigger>
            </div>

            <CollapsibleContent className="space-y-4 pt-3">
              {layerDef?.AdvancedSettingsComponent && (
                <layerDef.AdvancedSettingsComponent
                  layer={layer}
                  onUpdate={(data) => updateLayer(layer.id, data)}
                  sampleData={resolvedSampleData}
                />
              )}

              <div className="space-y-1.5 pt-2 border-t border-border/40">
                <Label className="text-xs text-muted-foreground">
                  Only Show If Condition (Optional)
                </Label>
                <VariableFieldInput
                  value={layer.show_if || ""}
                  onChange={(show_if) => updateLayer(layer.id, { show_if })}
                  defaultVarName="condition"
                  placeholder="e.g. {{is_vip}}"
                />
                <div className="text-[11px] text-muted-foreground">
                  Layer will be hidden when this expression evaluates to false
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-border/40">
                <Label className="text-xs text-muted-foreground">
                  Layer ID
                </Label>
                <div className="flex gap-2 flex-wrap items-center">
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(layer.id);
                          toast.success("Layer ID copied");
                        }}
                        className="bg-muted hover:bg-muted/80 text-foreground font-mono rounded px-2 py-1 text-xs flex items-center gap-1.5 transition-colors"
                      >
                        <CopyIcon className="h-3 w-3 text-muted-foreground" />
                        <span>{layer.id}</span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>Click to copy layer ID</TooltipContent>
                  </Tooltip>
                </div>

                <div className="space-y-1.5 pt-1">
                  <Label className="text-xs text-muted-foreground">
                    Rename Layer ID
                  </Label>
                  <Input
                    value={idDraft}
                    onChange={(e) => setIdDraft(e.target.value)}
                    onBlur={commitRenameId}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        commitRenameId();
                        e.currentTarget.blur();
                      } else if (e.key === "Escape") {
                        setIdDraft(layer.id);
                        e.currentTarget.blur();
                      }
                    }}
                    className="font-mono text-xs"
                    placeholder="layer_id"
                  />
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>

          <div className="pt-3 border-t border-border/50">
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => duplicateLayer(layer.id)}
                className="flex-1 flex gap-2"
              >
                <CopyPlusIcon className="h-4 w-4" />
                <span>Duplicate</span>
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  removeLayer(layer.id);
                  onClose();
                }}
                className="flex gap-2"
              >
                <Trash2Icon className="h-4 w-4" />
                <span>Delete</span>
              </Button>
            </div>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
