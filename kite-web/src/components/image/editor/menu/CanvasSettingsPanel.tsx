import React, { useEffect, useMemo, useState } from "react";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  CopyIcon,
  HelpCircleIcon,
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import env from "@/lib/env/client";
import { normalizeImageFormat, useImageEditorStore } from "@/lib/image/state";
import {
  ImageFormatJPEG,
  ImageFormatPNG,
  MaxDimension,
  MinDimension,
} from "@/lib/types/image.gen";
import { cn } from "@/lib/utils";
import { VariablesPanel } from "./VariablesPanel";

const CANVAS_SIZE_PRESETS = [
  { label: "Rank & Level Card (850 × 280)", w: 850, h: 280 },
  { label: "Welcome Banner (800 × 360)", w: 800, h: 360 },
  { label: "Standard Card (800 × 400)", w: 800, h: 400 },
  { label: "Server Leaderboard (800 × 480)", w: 800, h: 480 },
  { label: "Level Up Announcement (800 × 260)", w: 800, h: 260 },
  { label: "Discord Welcome Banner (1200 × 400)", w: 1200, h: 400 },
  { label: "Discord Server Banner (960 × 540)", w: 960, h: 540 },
  { label: "Discord Embed Card (800 × 450)", w: 800, h: 450 },
  { label: "Discord Profile Banner (600 × 240)", w: 600, h: 240 },
  { label: "Discord Server Icon (512 × 512)", w: 512, h: 512 },
];

export function SettingsTab({
  hideHeader = false,
  forceAdvancedOpen,
}: {
  hideHeader?: boolean;
  forceAdvancedOpen?: boolean;
}) {
  return (
    <CanvasProperties
      className="relative w-full h-full flex flex-col min-h-0 overflow-hidden"
      hideHeader={hideHeader}
      forceAdvancedOpen={forceAdvancedOpen}
    />
  );
}

export function CanvasProperties({
  onClose,
  className,
  hideHeader = false,
  forceAdvancedOpen,
}: {
  onClose?: () => void;
  className?: string;
  hideHeader?: boolean;
  forceAdvancedOpen?: boolean;
}) {
  const template = useImageEditorStore((s) => s.template);
  const setName = useImageEditorStore((s) => s.setName);
  const setDescription = useImageEditorStore((s) => s.setDescription);
  const setDimensions = useImageEditorStore((s) => s.setDimensions);
  const setCanvasBorderRadius = useImageEditorStore(
    (s) => s.setCanvasBorderRadius
  );
  const setFormat = useImageEditorStore((s) => s.setFormat);
  const beginAction = useImageEditorStore((s) => s.beginAction);
  const endAction = useImageEditorStore((s) => s.endAction);
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    if (forceAdvancedOpen) {
      setShowAdvanced(true);
    }
  }, [forceAdvancedOpen]);

  const canvasRadius = template.data?.border_radius ?? 0;
  const maxRadius = Math.round(Math.min(template.width, template.height) / 2);
  const normalizedFormat = normalizeImageFormat(template.format);

  const templateDataBytes = useMemo(() => {
    try {
      return new Blob([JSON.stringify(template.data)]).size;
    } catch {
      return 0;
    }
  }, [template.data]);
  const isNearSizeLimit = templateDataBytes > 750 * 1024;

  const matchedPreset = CANVAS_SIZE_PRESETS.find(
    (p) => p.w === template.width && p.h === template.height
  );
  const selectedPresetValue = matchedPreset ? matchedPreset.label : "custom";

  const tmplSlug =
    (template.name || "image")
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "") || "image";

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
            <div className="flex items-center justify-between gap-2 mb-1">
              <div className="flex items-center gap-1.5">
                <div className="text-lg font-bold text-foreground">
                  Canvas settings
                </div>
                <a
                  href={`${env.NEXT_PUBLIC_DOCS_LINK}/reference/image-templates#canvas-settings`}
                  target="_blank"
                  rel="noreferrer"
                  title="View documentation"
                  className="inline-flex items-center"
                >
                  <HelpCircleIcon className="h-4 w-4 text-muted-foreground hover:text-foreground transition-colors" />
                </a>
              </div>
              {!hideHeader && onClose && (
                <XIcon
                  className="h-5 w-5 text-muted-foreground hover:text-foreground cursor-pointer shrink-0"
                  onClick={onClose}
                />
              )}
            </div>
            <div className="text-sm text-muted-foreground leading-relaxed mb-4">
              Configure template dimensions, corner rounding, and preview data.
            </div>
          </div>

          <div className="space-y-3 pt-3 border-t border-border/50">
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Template Name
              </Label>
              <Input
                value={template.name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Template name"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Description (Optional)
              </Label>
              <Input
                value={template.description || ""}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Output Format
              </Label>
              <Select value={normalizedFormat} onValueChange={setFormat}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ImageFormatPNG}>
                    PNG (Lossless, supports transparency)
                  </SelectItem>
                  <SelectItem value={ImageFormatJPEG}>
                    JPEG (Compact, smaller file size)
                  </SelectItem>
                </SelectContent>
              </Select>
              {normalizedFormat === ImageFormatJPEG && (
                <p className="text-[11px] text-muted-foreground">
                  JPEG does not support transparency; transparent areas render
                  on a dark background.
                </p>
              )}
            </div>
            {isNearSizeLimit && (
              <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-2 text-xs text-amber-600 dark:text-amber-400">
                Template data is{" "}
                {(templateDataBytes / (1024 * 1024)).toFixed(2)} MB (nearing the
                1 MB limit). Simplify drawings or large layers to stay under the
                limit.
              </div>
            )}
          </div>

          <div className="space-y-4 pt-3 border-t border-border/50">
            <div className="text-sm font-medium text-foreground">
              Canvas Dimensions
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs text-muted-foreground">
                Size Preset
              </Label>
              <Select
                value={selectedPresetValue}
                onValueChange={(val) => {
                  if (val === "custom") return;
                  const preset = CANVAS_SIZE_PRESETS.find(
                    (p) => p.label === val
                  );
                  if (preset) setDimensions(preset.w, preset.h);
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Choose a size preset..." />
                </SelectTrigger>
                <SelectContent>
                  {CANVAS_SIZE_PRESETS.map((p) => (
                    <SelectItem key={p.label} value={p.label}>
                      {p.label}
                    </SelectItem>
                  ))}
                  {!matchedPreset && (
                    <SelectItem value="custom">
                      Custom ({template.width} × {template.height})
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Width (px)
                </Label>
                <NumberInput
                  min={MinDimension}
                  max={MaxDimension}
                  value={template.width}
                  fallbackOnBlur={800}
                  onChange={(val) => setDimensions(val, template.height)}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Height (px)
                </Label>
                <NumberInput
                  min={MinDimension}
                  max={MaxDimension}
                  value={template.height}
                  fallbackOnBlur={360}
                  onChange={(val) => setDimensions(template.width, val)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label className="text-xs text-muted-foreground">
                  Corner Radius (px)
                </Label>
                <span className="text-xs text-muted-foreground font-mono">
                  {canvasRadius}px
                </span>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={0}
                  max={maxRadius}
                  step={1}
                  value={canvasRadius}
                  onPointerDown={beginAction}
                  onPointerUp={endAction}
                  onPointerCancel={endAction}
                  onChange={(e) =>
                    setCanvasBorderRadius(parseInt(e.target.value) || 0)
                  }
                  className="flex-1 accent-primary h-2 bg-muted rounded cursor-pointer"
                />
                <NumberInput
                  min={0}
                  max={maxRadius}
                  value={canvasRadius}
                  onChange={(val) => setCanvasBorderRadius(val)}
                  className="w-16 h-8 text-xs font-mono text-center"
                />
              </div>
            </div>
          </div>

          <VariablesPanel
            layers={template.data.layers}
            sampleData={template.sample_data || {}}
          />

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

            <CollapsibleContent className="space-y-3 pt-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-muted-foreground">
                  Developer IDs &amp; References
                </Label>
                <div className="flex gap-2 flex-wrap items-center">
                  {template.id && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(template.id);
                            toast.success("Template ID copied");
                          }}
                          className="bg-muted hover:bg-muted/80 text-foreground font-mono rounded px-2 py-1 text-xs flex items-center gap-1.5 transition-colors"
                        >
                          <CopyIcon className="h-3 w-3 text-muted-foreground" />
                          <span>{template.id}</span>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent>Click to copy template ID</TooltipContent>
                    </Tooltip>
                  )}
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(`{{${tmplSlug}}}`);
                          toast.success("Template tag copied");
                        }}
                        className="bg-primary/10 hover:bg-primary/20 text-primary font-mono rounded px-2 py-1 text-xs flex items-center gap-1.5 transition-colors"
                      >
                        <CopyIcon className="h-3 w-3 opacity-70" />
                        <span>{`{{${tmplSlug}}}`}</span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent>Click to copy template tag</TooltipContent>
                  </Tooltip>
                </div>
              </div>
            </CollapsibleContent>
          </Collapsible>
        </div>
      </ScrollArea>
    </div>
  );
}
