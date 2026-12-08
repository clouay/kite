import React, { useEffect, useMemo, useState } from "react";
import { IMAGE_EDITOR_BETA, getImageBetaGitHubIssuesUrl } from "@/lib/image/beta";
import {
  ArrowLeftIcon,
  CheckIcon,
  DownloadIcon,
  EyeIcon,
  Loader2Icon,
  RefreshCwIcon,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ThemeSwitch from "@/components/common/ThemeSwitch";
import { toast } from "sonner";

interface Props {
  hasUnsavedChanges: boolean;
  isSaving: boolean;
  onSave: () => void;
  onExit: () => void;
  onOpenOnboarding: () => void;
  onOpenBetaNotice: () => void;
}

export default function ImageNav({
  hasUnsavedChanges,
  isSaving,
  onSave,
  onExit,
  onOpenOnboarding,
  onOpenBetaNotice,
}: Props) {
  const appId = useAppId();
  const template = useImageEditorStore((s) => s.template);
  const renderPreviewMutation = useImageTemplateRenderPreviewMutation(appId);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "s" && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        if (!isSaving) onSave();
        return;
      }
      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === "INPUT" ||
            target.tagName === "TEXTAREA" ||
            target.isContentEditable)
        ) {
          return;
        }
        e.preventDefault();
        onOpenOnboarding();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onSave, isSaving, onOpenOnboarding]);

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
  const normalizedFormat = normalizeImageFormat(template.format).toUpperCase();
  const previewSizeLabel = useMemo(() => {
    if (!previewDataUrl) return null;
    const commaIdx = previewDataUrl.indexOf(",");
    if (commaIdx === -1) return null;
    const b64 = previewDataUrl.slice(commaIdx + 1).replace(/=+$/, "");
    const kb = Math.max(1, Math.round((b64.length * 3) / 4 / 1024));
    return `~${kb} KB`;
  }, [previewDataUrl]);

  return (
    <>
      <div className="h-12 flex-none shrink-0 flex items-center justify-between px-3 md:px-4 select-none bg-muted/70">
        <div className="flex items-center space-x-2 sm:space-x-4 md:space-x-6 min-w-0">
          <button
            type="button"
            data-onboarding="nav-back"
            className="flex space-x-2 text-foreground/80 hover:text-foreground items-center p-1.5 md:p-0 rounded-md hover:bg-muted md:hover:bg-transparent cursor-pointer shrink-0"
            onClick={onExit}
            title="Back to app"
            aria-label="Back to app"
          >
            <ArrowLeftIcon className="h-5 w-5 flex-none" />
            <span className="hidden md:inline whitespace-nowrap">
              Back to app
            </span>
          </button>

          {isSaving ? (
            <div
              data-onboarding="nav-save"
              className="flex space-x-2 text-foreground/80 hover:text-foreground items-center p-1.5 md:p-0 shrink-0"
              title="Saving changes"
            >
              <RefreshCwIcon className="h-5 w-5 animate-spin flex-none" />
              <span className="hidden md:inline whitespace-nowrap">
                Saving changes
              </span>
            </div>
          ) : hasUnsavedChanges ? (
            <button
              type="button"
              data-onboarding="nav-save"
              className="flex space-x-2 text-foreground/80 hover:text-foreground items-center p-1.5 md:p-0 rounded-md hover:bg-muted md:hover:bg-transparent cursor-pointer shrink-0"
              onClick={onSave}
              title="Save changes"
              aria-label="Save changes"
            >
              <div className="h-3 w-3 rounded-full bg-foreground/80 flex-none" />
              <span className="text-xs font-medium md:text-base md:font-normal whitespace-nowrap">
                <span className="md:hidden">Save</span>
                <span className="hidden md:inline">Save changes</span>
              </span>
            </button>
          ) : (
            <div
              data-onboarding="nav-save"
              className="flex space-x-2 text-foreground/70 items-center p-1.5 md:p-0 shrink-0"
              title="No unsaved changes"
            >
              <CheckIcon className="h-5 w-5 flex-none" />
              <span className="hidden md:inline whitespace-nowrap">
                No unsaved changes
              </span>
            </div>
          )}

          <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-border/60 min-w-0">
            <span className="text-sm font-medium text-foreground/80 truncate max-w-[180px]">
              {template.name || "Untitled"}
            </span>
            {IMAGE_EDITOR_BETA && (
              <button
                type="button"
                onClick={onOpenBetaNotice}
                title="Image editor beta status"
                className="cursor-pointer shrink-0"
              >
                <Badge
                  variant="secondary"
                  className="text-[11px] font-normal px-1.5 py-0 h-5 hover:bg-secondary/80 transition-colors"
                >
                  Beta
                </Badge>
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center space-x-2 sm:space-x-3 md:space-x-5 shrink-0">
          <button
            type="button"
            data-onboarding="nav-preview"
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
            <DialogTitle className="flex items-center gap-2 flex-wrap">
              <span>Preview</span>
              <Badge variant="outline" className="text-[10px] font-mono">
                {normalizedFormat}
              </Badge>
              {previewSizeLabel && (
                <Badge variant="secondary" className="text-[10px] font-mono">
                  {previewSizeLabel}
                </Badge>
              )}
            </DialogTitle>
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

          <div
            className={`flex items-center flex-wrap gap-2 ${
              IMAGE_EDITOR_BETA ? "justify-between" : "justify-end"
            }`}
          >
            {IMAGE_EDITOR_BETA && (
              <a
                href={getImageBetaGitHubIssuesUrl()}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-muted-foreground hover:text-foreground hover:underline transition-colors"
              >
                Report a rendering bug
              </a>
            )}
            <div className="flex items-center gap-2">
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
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
