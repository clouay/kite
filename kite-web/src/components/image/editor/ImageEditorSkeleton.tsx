import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { ImageTemplate } from "@/lib/types/wire.gen";
import { Layer } from "@/lib/types/image.gen";

export interface ImageEditorSkeletonHint {
  width: number;
  height: number;
  borderRadius: number;
  layerCount: number;
}

const HINT_STORAGE_PREFIX = "kite_img_skeleton_";

function getTemplateRadius(template: Pick<ImageTemplate, "data">): number {
  const data = template.data as any;
  if (typeof data?.border_radius === "number") return data.border_radius;
  const bg = (data?.layers as Layer[] | undefined)?.find(
    (l) => l.type === "background"
  );
  return typeof bg?.border_radius === "number" ? bg.border_radius : 16;
}

export function saveImageEditorSkeletonHint(
  template: Pick<ImageTemplate, "id" | "width" | "height" | "data">
) {
  if (typeof window === "undefined" || !template?.id) return;
  try {
    const hint: ImageEditorSkeletonHint = {
      width: template.width > 0 ? template.width : 850,
      height: template.height > 0 ? template.height : 280,
      borderRadius: getTemplateRadius(template),
      layerCount: template.data?.layers?.length ?? 5,
    };
    window.sessionStorage.setItem(
      `${HINT_STORAGE_PREFIX}${template.id}`,
      JSON.stringify(hint)
    );
  } catch {
    // sessionStorage unavailable
  }
}

export function readImageEditorSkeletonHint(
  imageId: string
): ImageEditorSkeletonHint | null {
  if (typeof window === "undefined" || !imageId) return null;
  try {
    const raw = window.sessionStorage.getItem(
      `${HINT_STORAGE_PREFIX}${imageId}`
    );
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      typeof parsed.width === "number" &&
      typeof parsed.height === "number"
    ) {
      return {
        width: parsed.width,
        height: parsed.height,
        borderRadius:
          typeof parsed.borderRadius === "number" ? parsed.borderRadius : 16,
        layerCount:
          typeof parsed.layerCount === "number" ? parsed.layerCount : 5,
      };
    }
  } catch {
    // ignore invalid storage
  }
  return null;
}

const LAYER_ROW_WIDTHS = [
  { title: "w-28", sub: "w-36" },
  { title: "w-24", sub: "w-20" },
  { title: "w-32", sub: "w-28" },
  { title: "w-20", sub: "w-24" },
  { title: "w-28", sub: "w-32" },
  { title: "w-24", sub: "w-24" },
  { title: "w-36", sub: "w-20" },
];

export default function ImageEditorSkeleton({
  hint,
}: {
  hint?: Partial<ImageEditorSkeletonHint> | null;
}) {
  const w = hint?.width && hint.width > 0 ? hint.width : 850;
  const h = hint?.height && hint.height > 0 ? hint.height : 280;
  const borderRadius =
    typeof hint?.borderRadius === "number" ? hint.borderRadius : 16;
  const layerCount = typeof hint?.layerCount === "number" ? hint.layerCount : 5;
  const rowCount = Math.min(7, Math.max(2, layerCount));
  const ratio = w / h;

  return (
    <div className="flex flex-col h-[100dvh] w-full overflow-hidden bg-background">
      <span className="sr-only" role="status">
        Loading image editor...
      </span>

      <div
        aria-busy="true"
        aria-hidden="true"
        inert
        className="flex flex-col flex-1 min-h-0 w-full overflow-hidden"
      >
        {/* Top Nav skeleton matching responsive ImageNav */}
        <div className="h-12 flex-none shrink-0 flex items-center justify-between px-3 md:px-4 select-none bg-muted/70">
          <div className="flex items-center space-x-2 sm:space-x-4 md:space-x-8">
            <div className="flex items-center space-x-2 p-1.5 md:p-0">
              <Skeleton className="h-5 w-5 rounded motion-reduce:animate-none" />
              <Skeleton className="hidden md:block h-4 w-24 motion-reduce:animate-none" />
            </div>
            <div className="flex items-center space-x-2 p-1.5 md:p-0">
              <Skeleton className="h-5 w-5 rounded-full motion-reduce:animate-none" />
              <Skeleton className="hidden md:block h-4 w-36 motion-reduce:animate-none" />
            </div>
          </div>

          <div className="flex items-center space-x-2 sm:space-x-4 md:space-x-6">
            <div className="flex items-center space-x-2 p-1.5 md:p-0">
              <Skeleton className="h-5 w-5 rounded motion-reduce:animate-none" />
              <Skeleton className="hidden md:block h-4 w-14 motion-reduce:animate-none" />
            </div>
            <Skeleton className="h-8 w-8 rounded-md motion-reduce:animate-none" />
          </div>
        </div>

        {/* Main Workspace */}
        <div className="flex flex-auto min-h-0 overflow-hidden relative">
          {/* Desktop Left Sidebar matching ImageMenu */}
          <div className="hidden md:flex flex-none h-full min-h-0 overflow-hidden">
            {/* Icon Rail */}
            <div className="flex-none flex flex-col justify-between bg-muted/50 h-full">
              <div className="flex-none flex flex-col items-center gap-1">
                <div className="p-3 bg-background/50 border-l-[3px] border-primary">
                  <Skeleton className="size-8 rounded-md motion-reduce:animate-none" />
                </div>
                <div className="p-3">
                  <Skeleton className="size-8 rounded-md motion-reduce:animate-none" />
                </div>
                <div className="p-3">
                  <Skeleton className="size-8 rounded-md motion-reduce:animate-none" />
                </div>
              </div>
              <div className="flex-none flex flex-col items-center gap-1">
                <div className="p-3">
                  <Skeleton className="size-8 rounded-md motion-reduce:animate-none" />
                </div>
              </div>
            </div>

            {/* Layers Drawer (w-96) */}
            <div className="flex-none relative w-96 h-full min-h-0 overflow-hidden bg-muted/30 flex flex-col">
              <div className="p-5 flex-none">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-7 w-20 motion-reduce:animate-none" />
                    <Skeleton className="h-5 w-7 rounded-full motion-reduce:animate-none" />
                  </div>
                  <Skeleton className="h-9 w-28 rounded-md motion-reduce:animate-none" />
                </div>
                <Skeleton className="h-10 w-full rounded-md motion-reduce:animate-none" />
              </div>

              <div className="flex-1 min-h-0 pl-3 pr-3 pb-5 space-y-1 overflow-hidden">
                {Array.from({ length: rowCount }).map((_, idx) => {
                  const widths =
                    LAYER_ROW_WIDTHS[idx % LAYER_ROW_WIDTHS.length];
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between p-2 rounded-md"
                    >
                      <div className="flex items-center space-x-3 min-w-0 flex-1 mr-2">
                        <Skeleton className="w-8 h-8 rounded-md flex-none motion-reduce:animate-none" />
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <Skeleton
                            className={`h-4 ${widths.title} max-w-full motion-reduce:animate-none`}
                          />
                          <Skeleton
                            className={`h-3 ${widths.sub} max-w-full motion-reduce:animate-none`}
                          />
                        </div>
                      </div>
                      <div className="flex items-center space-x-1 shrink-0">
                        <Skeleton className="h-7 w-7 rounded-md motion-reduce:animate-none" />
                        <Skeleton className="h-7 w-7 rounded-md motion-reduce:animate-none" />
                        <Skeleton className="h-7 w-7 rounded-md motion-reduce:animate-none" />
                      </div>
                    </div>
                  );
                })}

                {/* Canvas base section */}
                <div className="pt-3 mt-2 border-t border-border/50">
                  <Skeleton className="h-3 w-20 mx-2 mb-2 motion-reduce:animate-none" />
                  <div className="flex items-center p-2 space-x-3">
                    <Skeleton className="w-8 h-8 rounded-md flex-none motion-reduce:animate-none" />
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <Skeleton className="h-4 w-16 motion-reduce:animate-none" />
                      <Skeleton className="h-3 w-28 motion-reduce:animate-none" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Canvas Area */}
          <div
            className="flex-auto min-h-0 relative pb-14 md:pb-0 bg-muted/20 overflow-hidden"
            style={{
              backgroundImage:
                "radial-gradient(hsl(var(--muted-foreground) / 0.22) 1px, transparent 1px)",
              backgroundSize: "20px 20px",
            }}
          >
            <div
              className="w-full h-full p-4 sm:p-8 md:p-12 flex items-center justify-center"
              style={{ containerType: "size" }}
            >
              {/* Format-aware artboard skeleton */}
              <div
                className="ring-1 ring-border/80 shadow-2xl overflow-hidden bg-card/80 dark:bg-[#111214] relative max-w-full max-h-full"
                style={{
                  aspectRatio: `${w} / ${h}`,
                  width: `min(100cqw, calc(100cqh * ${ratio}), ${Math.round(
                    w * 0.85
                  )}px)`,
                  borderRadius: `${Math.min(Math.max(borderRadius, 0), 32)}px`,
                }}
              >
                {ratio >= 2.0 ? (
                  /* Wide banner / rank card */
                  <div className="w-full h-full p-[7%] flex items-center gap-[6%]">
                    <Skeleton className="h-[58%] aspect-square rounded-full flex-none motion-reduce:animate-none" />
                    <div className="flex-1 min-w-0 h-full flex flex-col justify-center gap-[10%]">
                      <div className="flex items-center justify-between gap-4">
                        <Skeleton className="h-5 sm:h-7 w-2/5 rounded-md motion-reduce:animate-none" />
                        <Skeleton className="h-5 w-16 rounded-full motion-reduce:animate-none" />
                      </div>
                      <Skeleton className="h-3.5 sm:h-4 w-1/3 rounded-md motion-reduce:animate-none" />
                      <Skeleton className="h-3 sm:h-4 w-full rounded-full mt-1 motion-reduce:animate-none" />
                    </div>
                  </div>
                ) : ratio > 1.25 ? (
                  /* Standard landscape / 16:9 card */
                  <div className="w-full h-full p-[6%] flex flex-col justify-between">
                    <div className="flex items-center gap-[4%]">
                      <Skeleton className="h-10 sm:h-14 aspect-square rounded-full flex-none motion-reduce:animate-none" />
                      <div className="space-y-2 flex-1 min-w-0">
                        <Skeleton className="h-5 w-1/3 rounded-md motion-reduce:animate-none" />
                        <Skeleton className="h-3.5 w-1/4 rounded-md motion-reduce:animate-none" />
                      </div>
                      <Skeleton className="h-6 w-20 rounded-full flex-none motion-reduce:animate-none" />
                    </div>
                    <div className="space-y-2.5 my-auto">
                      <Skeleton className="h-4 w-4/5 rounded-md motion-reduce:animate-none" />
                      <Skeleton className="h-4 w-3/5 rounded-md motion-reduce:animate-none" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-6 w-24 rounded-full motion-reduce:animate-none" />
                      <Skeleton className="h-6 w-20 rounded-full motion-reduce:animate-none" />
                    </div>
                  </div>
                ) : ratio >= 0.85 ? (
                  /* Square card / icon */
                  <div className="w-full h-full p-[10%] flex flex-col items-center justify-center gap-[8%]">
                    <Skeleton className="w-[34%] aspect-square rounded-full motion-reduce:animate-none" />
                    <div className="w-full flex flex-col items-center gap-2">
                      <Skeleton className="h-5 w-3/5 rounded-md motion-reduce:animate-none" />
                      <Skeleton className="h-3.5 w-2/5 rounded-md motion-reduce:animate-none" />
                    </div>
                    <Skeleton className="h-7 w-1/2 rounded-full motion-reduce:animate-none" />
                  </div>
                ) : (
                  /* Portrait / tall list or profile card */
                  <div className="w-full h-full p-[8%] flex flex-col gap-[6%]">
                    <div className="flex flex-col items-center gap-2.5 pt-2">
                      <Skeleton className="w-14 sm:w-16 aspect-square rounded-full motion-reduce:animate-none" />
                      <Skeleton className="h-5 w-1/2 rounded-md motion-reduce:animate-none" />
                      <Skeleton className="h-3.5 w-1/3 rounded-md motion-reduce:animate-none" />
                    </div>
                    <div className="flex-1 flex flex-col justify-center gap-2.5">
                      <Skeleton className="h-9 w-full rounded-md motion-reduce:animate-none" />
                      <Skeleton className="h-9 w-full rounded-md motion-reduce:animate-none" />
                      <Skeleton className="h-9 w-full rounded-md motion-reduce:animate-none" />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom-Right Canvas Controls (desktop) */}
            <div className="hidden md:flex flex-col gap-px p-1 rounded-md border border-border/60 bg-card/80 shadow-sm absolute bottom-4 right-4">
              {Array.from({ length: 6 }).map((_, idx) => (
                <Skeleton
                  key={idx}
                  className="h-7 w-7 rounded-sm motion-reduce:animate-none"
                />
              ))}
            </div>
          </div>
        </div>

        {/* Mobile Bottom Bar skeleton */}
        <div className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-background/95 border-t border-border px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-2">
          <Skeleton className="h-9 w-28 rounded-full motion-reduce:animate-none" />
          <div className="flex items-center gap-0.5 bg-muted/60 p-0.5 rounded-full border border-border/50">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Skeleton
                key={idx}
                className="size-8 rounded-full motion-reduce:animate-none"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
