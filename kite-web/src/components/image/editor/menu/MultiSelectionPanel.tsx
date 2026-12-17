import React, { useEffect, useMemo, useState } from "react";
import {
  CopyPlusIcon,
  EyeIcon,
  EyeOffIcon,
  GroupIcon,
  LockIcon,
  Trash2Icon,
  UngroupIcon,
  UnlockIcon,
  XIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useImageEditorStore } from "@/lib/image/state";
import { Layer, LayerGroup } from "@/lib/types/image.gen";
import { cn } from "@/lib/utils";

export function MultiSelectionProperties({
  ids,
  onClose,
  className,
}: {
  ids: string[];
  onClose: () => void;
  className?: string;
}) {
  const template = useImageEditorStore((s) => s.template);
  const updateLayers = useImageEditorStore((s) => s.updateLayers);
  const duplicateLayers = useImageEditorStore((s) => s.duplicateLayers);
  const removeLayers = useImageEditorStore((s) => s.removeLayers);
  const alignLayers = useImageEditorStore((s) => s.alignLayers);
  const groupLayers = useImageEditorStore((s) => s.groupLayers);
  const ungroupLayers = useImageEditorStore((s) => s.ungroupLayers);
  const renameGroup = useImageEditorStore((s) => s.renameGroup);
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);

  const selectedSet = useMemo(() => new Set(ids), [ids]);
  const layers = useMemo(
    () => template.data.layers.filter((l: Layer) => selectedSet.has(l.id)),
    [template.data.layers, selectedSet]
  );

  const groupIds = Array.from(
    new Set(layers.map((l: Layer) => l.group_id).filter(Boolean))
  ) as string[];
  const activeGroup =
    groupIds.length === 1
      ? (() => {
          const g = (template.data.groups || []).find(
            (x: LayerGroup) => x.id === groupIds[0]
          );
          if (!g) return null;
          const totalInGroup = template.data.layers.filter(
            (l: Layer) => l.group_id === g.id
          ).length;
          return totalInGroup === layers.length ? g : null;
        })()
      : null;

  const [draftGroupName, setDraftGroupName] = useState(activeGroup?.name || "");

  useEffect(() => {
    setDraftGroupName(activeGroup?.name || "");
  }, [activeGroup?.id, activeGroup?.name]);

  if (layers.length <= 1) return null;

  const commitGroupName = () => {
    if (!activeGroup) return;
    const trimmed = draftGroupName.trim();
    if (!trimmed || trimmed === activeGroup.name) {
      setDraftGroupName(activeGroup.name);
      return;
    }
    renameGroup(activeGroup.id, trimmed);
  };

  const anyGrouped = groupIds.length > 0;

  const allHidden = layers.every((l: Layer) => l.visible === false);
  const allLocked = layers.every((l: Layer) => !!l.locked);
  const avgOpacity =
    layers.reduce((sum: number, l: Layer) => sum + (l.opacity ?? 1), 0) /
    layers.length;
  const opacityPct = Math.round(avgOpacity * 100);

  return (
    <div
      className={cn(
        "absolute top-0 left-0 w-96 h-full bg-background flex flex-col min-h-0 overflow-hidden z-20",
        className
      )}
    >
      <ScrollArea className="flex-1 min-h-0 w-full [&_[data-radix-scroll-area-viewport]]:overscroll-contain">
        <div className="p-5 space-y-5 pb-8">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2">
                <div className="text-xl font-bold text-foreground">
                  Selected Layers
                </div>
                <Badge variant="secondary" className="text-xs font-mono">
                  {layers.length}
                </Badge>
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                Hold Shift or Ctrl/Cmd to add or remove layers, or drag a
                selection box on the canvas.
              </div>
            </div>
            <XIcon
              className="h-6 w-6 text-muted-foreground hover:text-foreground cursor-pointer flex-none"
              onClick={onClose}
            />
          </div>

          <div className="space-y-2 pt-3 border-t border-border/50">
            <Label className="text-xs text-muted-foreground">Group</Label>
            {activeGroup ? (
              <div className="flex items-center gap-2">
                <Input
                  value={draftGroupName}
                  onChange={(e) => setDraftGroupName(e.target.value)}
                  onBlur={commitGroupName}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      commitGroupName();
                      e.currentTarget.blur();
                    } else if (e.key === "Escape") {
                      setDraftGroupName(activeGroup.name);
                      e.currentTarget.blur();
                    }
                  }}
                  placeholder="Group name"
                  className="flex-1 h-9"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="gap-1.5 h-9 flex-none"
                  onClick={() => ungroupLayers(activeGroup.id)}
                >
                  <UngroupIcon className="h-4 w-4" />
                  <span>Ungroup</span>
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="flex-1 gap-1.5 h-9"
                  onClick={() => groupLayers(ids)}
                >
                  <GroupIcon className="h-4 w-4" />
                  <span>Group {layers.length} Layers</span>
                </Button>
                {anyGrouped && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="gap-1.5 h-9 flex-none"
                    onClick={() => ungroupLayers(ids)}
                  >
                    <UngroupIcon className="h-4 w-4" />
                    <span>Ungroup</span>
                  </Button>
                )}
              </div>
            )}
          </div>

          <div className="space-y-2 pt-3 border-t border-border/50">
            <Label className="text-xs text-muted-foreground">
              Bulk Visibility &amp; Lock
            </Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => updateLayers(ids, { visible: allHidden })}
              >
                {allHidden ? (
                  <>
                    <EyeIcon className="h-4 w-4" />
                    <span>Show All</span>
                  </>
                ) : (
                  <>
                    <EyeOffIcon className="h-4 w-4" />
                    <span>Hide All</span>
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-2"
                onClick={() => updateLayers(ids, { locked: !allLocked })}
              >
                {allLocked ? (
                  <>
                    <UnlockIcon className="h-4 w-4" />
                    <span>Unlock All</span>
                  </>
                ) : (
                  <>
                    <LockIcon className="h-4 w-4" />
                    <span>Lock All</span>
                  </>
                )}
              </Button>
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-border/50">
            <div className="flex items-center justify-between">
              <Label className="text-xs text-muted-foreground">
                Group Opacity
              </Label>
              <span className="text-xs text-muted-foreground font-mono">
                {opacityPct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={opacityPct}
              onPointerDown={beginAction}
              onPointerUp={endAction}
              onPointerCancel={endAction}
              onChange={(e) =>
                updateLayers(ids, {
                  opacity: Math.max(
                    0,
                    Math.min(1, parseInt(e.target.value, 10) / 100)
                  ),
                })
              }
              className="w-full accent-primary h-2 bg-muted rounded cursor-pointer"
            />
          </div>

          <div className="space-y-2 pt-3 border-t border-border/50">
            <Label className="text-xs text-muted-foreground">
              Align Selection
            </Label>
            <div className="grid grid-cols-3 gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8"
                onClick={() => alignLayers(ids, "left")}
              >
                Left
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8"
                onClick={() => alignLayers(ids, "center-x")}
              >
                Center H
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8"
                onClick={() => alignLayers(ids, "right")}
              >
                Right
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8"
                onClick={() => alignLayers(ids, "top")}
              >
                Top
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8"
                onClick={() => alignLayers(ids, "center-y")}
              >
                Middle V
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="text-xs h-8"
                onClick={() => alignLayers(ids, "bottom")}
              >
                Bottom
              </Button>
            </div>
            {layers.length >= 3 && (
              <div className="grid grid-cols-2 gap-1.5 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs h-8"
                  onClick={() => alignLayers(ids, "distribute-x")}
                >
                  Distribute H
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs h-8"
                  onClick={() => alignLayers(ids, "distribute-y")}
                >
                  Distribute V
                </Button>
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-3 border-t border-border/50">
            <Label className="text-xs text-muted-foreground">Included</Label>
            <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
              {layers.map((l: Layer) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between text-xs px-2 py-1 rounded bg-muted/40"
                >
                  <span className="truncate">{l.name}</span>
                  <span className="text-[11px] text-muted-foreground ml-2 shrink-0">
                    {l.type}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-border/50">
            <div className="flex gap-2">
              <Button
                variant="secondary"
                onClick={() => duplicateLayers(ids)}
                className="flex-1 flex gap-2"
              >
                <CopyPlusIcon className="h-4 w-4" />
                <span>Duplicate {layers.length}</span>
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  removeLayers(ids);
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
