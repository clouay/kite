import React, { useEffect, useState } from "react";
import {
  ArrowLeftIcon,
  CheckIcon,
  DownloadIcon,
  EyeIcon,
  Loader2Icon,
  Redo2Icon,
  RefreshCwIcon,
  Undo2Icon,
} from "lucide-react";
import {
  normalizeImageFormat,
  useImageEditorStore,
} from "@/lib/image/state";
import { useAppId } from "@/lib/hooks/params";
import { useImageTemplateRenderPreviewMutation } from "@/lib/api/mutations";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import ThemeSwitch from "@/components/common/ThemeSwitch";
import { toast } from "sonner";

interface Props {
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  onSave: () => void;
  onExit: () => void;
}

export default function ImageNav({
  hasUnsavedChanges,
  isSaving,
  onSave,
  onExit,
}: Props) {
  const appId = useAppId();
  const template = useImageEditorStore((s) => s.template);
  const undo = useImageEditorStore((s) => s.undo);
  const redo = useImageEditorStore((s) => s.redo);
  const canUndo = useImageEditorStore((s) => s.canUndo());
  const canRedo = useImageEditorStore((s) => s.canRedo());
  const renderPreviewMutation = useImageTemplateRenderPreviewMutation(appId);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "s" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        if (!isSaving) onSave();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onSave, isSaving]);

  const handleRenderPreview = async () => {
    setPreviewOpen(true);
    // A failed re-render shouldn't keep showing the last image.
    setPreviewDataUrl(null);
    try {
      const res = await renderPreviewMutation.mutateAsync({
        width: template.width,
        height: template.height,
        format: normalizeImageFormat(template.format),
        data: template.data,
        sample_data: template.sample_data || {},
      });
      if (res.success && res.data) {
        setPreviewDataUrl(res.data.data_url);
      } else if (!res.success) {
        toast.error(
          `Failed to render preview: ${res.error?.message || "Unknown error"}`
        );
      }
    } catch (err: any) {
      toast.error(
        `Failed to render preview: ${err?.message || "Unknown error"}`
      );
    }
  };

  const handleDownloadPreview = () => {
    if (!previewDataUrl) return;
    const a = document.createElement("a");
    a.href = previewDataUrl;
    const ext =
      template.format === "jpeg" || template.format === "jpg" ? "jpg" : "png";
    a.download = `${(template.name || "template")
      .toLowerCase()
      .replace(/\s+/g, "-")}.${ext}`;
    a.click();
  };

  const ratio = template.height > 0 ? template.width / template.height : 16 / 9;

  return (
    <>
      <div className="h-12 flex-none shrink-0 flex items-center justify-between px-3 md:px-4 select-none bg-muted/70">
        <div className="flex items-center space-x-2 sm:space-x-4 md:space-x-8">
          <button
            type="button"
            className="flex space-x-2 text-foreground/80 hover:text-foreground items-center p-1.5 md:p-0 rounded-md hover:bg-muted md:hover:bg-transparent cursor-pointer"
            onClick={onExit}
            title="Back to App"
            aria-label="Back to App"
          >
            <ArrowLeftIcon className="h-5 w-5 flex-none" />
            <span className="hidden md:inline whitespace-nowrap">
              Back to App
            </span>
          </button>

          {isSaving ? (
            <div
              className="flex space-x-2 text-foreground/80 hover:text-foreground items-center p-1.5 md:p-0"
              title="Saving Changes"
            >
              <RefreshCwIcon className="h-5 w-5 animate-spin flex-none" />
              <span className="hidden md:inline whitespace-nowrap">
                Saving Changes
              </span>
            </div>
          ) : hasUnsavedChanges ? (
            <button
              type="button"
              className="flex space-x-2 text-foreground/80 hover:text-foreground items-center p-1.5 md:p-0 rounded-md hover:bg-muted md:hover:bg-transparent cursor-pointer"
              onClick={onSave}
              title="Save Changes"
              aria-label="Save Changes"
            >
              <div className="h-3 w-3 rounded-full bg-foreground/80 flex-none" />
              <span className="text-xs font-medium md:text-base md:font-normal whitespace-nowrap">
                <span className="md:hidden">Save</span>
                <span className="hidden md:inline">Save Changes</span>
              </span>
            </button>
          ) : (
            <div
              className="flex space-x-2 text-foreground/70 items-center p-1.5 md:p-0"
              title="No Unsaved Changes"
            >
              <CheckIcon className="h-5 w-5 flex-none" />
              <span className="hidden md:inline whitespace-nowrap">
                No Unsaved Changes
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-2 sm:space-x-4 md:space-x-6">
          <div className="hidden md:flex items-center space-x-1 mr-1">
            <button
              type="button"
              className="p-1.5 rounded-md text-foreground/80 hover:text-foreground hover:bg-muted disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
              onClick={undo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
            >
              <Undo2Icon className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="p-1.5 rounded-md text-foreground/80 hover:text-foreground hover:bg-muted disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
              onClick={redo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
            >
              <Redo2Icon className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            className="flex space-x-2 text-foreground/80 hover:text-foreground items-center p-1.5 md:p-0 rounded-md hover:bg-muted md:hover:bg-transparent cursor-pointer"
            onClick={handleRenderPreview}
            title="Preview"
            aria-label="Preview"
          >
            <EyeIcon className="h-5 w-5 flex-none" />
            <span className="hidden md:inline whitespace-nowrap">Preview</span>
          </button>

          <ThemeSwitch />
        </div>
      </div>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Preview</DialogTitle>
            <DialogDescription>
              Rendered image ({template.width} × {template.height}px) using
              sample data.
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-md bg-[#111214] p-4 border border-border overflow-auto max-h-[65vh] flex items-center justify-center">
            {renderPreviewMutation.isPending ? (
              <div
                aria-busy="true"
                className="relative flex items-center justify-center rounded-md bg-muted/20 border border-border/50 overflow-hidden max-w-full max-h-[55vh] animate-pulse motion-reduce:animate-none"
                style={{
                  aspectRatio: `${template.width} / ${template.height}`,
                  width: `min(100%, calc(55vh * ${ratio}), ${template.width}px)`,
                }}
              >
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-background/80 backdrop-blur-sm border border-border/60 text-xs sm:text-sm text-foreground/80">
                  <Loader2Icon className="h-4 w-4 animate-spin" />
                  <span>Rendering image...</span>
                </div>
              </div>
            ) : previewDataUrl ? (
              <img
                src={previewDataUrl}
                alt="Rendered output"
                className="max-w-full h-auto block"
              />
            ) : (
              <div className="py-12 text-sm text-muted-foreground">
                Could not render preview.
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              onClick={handleRenderPreview}
              disabled={renderPreviewMutation.isPending}
            >
              <RefreshCwIcon className="h-4 w-4 mr-2" />
              Re-render
            </Button>
            <Button
              onClick={handleDownloadPreview}
              disabled={!previewDataUrl || renderPreviewMutation.isPending}
            >
              <DownloadIcon className="h-4 w-4 mr-2" />
              Download
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
