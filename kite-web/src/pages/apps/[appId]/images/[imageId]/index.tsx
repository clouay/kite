import React, { useEffect, useMemo, useState } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import { useQueryClient } from "@tanstack/react-query";
import { useImageTemplate } from "@/lib/hooks/api";
import { useImageEditorStore } from "@/lib/image/state";
import ImageEditor from "@/components/image/editor/ImageEditor";
import ImageEditorSkeleton, {
  ImageEditorSkeletonHint,
  readImageEditorSkeletonHint,
  saveImageEditorSkeletonHint,
} from "@/components/image/editor/ImageEditorSkeleton";
import { APIResponse } from "@/lib/api/response";
import { ImageTemplateListResponse } from "@/lib/types/wire.gen";
import { Layer } from "@/lib/types/image.gen";
import { toast } from "sonner";

export default function AppImageTemplatePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const replaceAll = useImageEditorStore((s) => s.replaceAll);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [storedHint, setStoredHint] = useState<ImageEditorSkeletonHint | null>(
    null
  );

  const appId = router.query.appId as string | undefined;
  const imageId = router.query.imageId as string | undefined;

  const template = useImageTemplate((res) => {
    if (!res.success) {
      toast.error(
        `Failed to load image template: ${res?.error.message} (${res?.error.code})`
      );
      if (
        res.error.code === "unknown_image" ||
        res.error.code === "not_found"
      ) {
        router.push({
          pathname: "/apps/[appId]/images",
          query: { appId: router.query.appId },
        });
      }
    }
  });

  const cachedHint = useMemo<ImageEditorSkeletonHint | null>(() => {
    if (!appId || !imageId) return null;
    const listRes = queryClient.getQueryData<
      APIResponse<ImageTemplateListResponse>
    >(["apps", appId, "images"]);
    if (!listRes || !listRes.success) return null;
    const match = listRes.data.find((t) => t?.id === imageId);
    if (!match) return null;
    const data = match.data as any;
    const bg = (data?.layers as Layer[] | undefined)?.find(
      (l) => l.type === "background"
    );
    return {
      width: match.width,
      height: match.height,
      borderRadius:
        typeof data?.border_radius === "number"
          ? data.border_radius
          : typeof bg?.border_radius === "number"
          ? bg.border_radius
          : 16,
      layerCount: data?.layers?.length ?? 5,
    };
  }, [appId, imageId, queryClient]);

  useEffect(() => {
    if (!imageId || cachedHint) return;
    const fromStorage = readImageEditorSkeletonHint(imageId);
    if (fromStorage) setStoredHint(fromStorage);
  }, [imageId, cachedHint]);

  useEffect(() => {
    if (template && loadedId !== template.id) {
      saveImageEditorSkeletonHint(template);
      replaceAll(template);
      setLoadedId(template.id);
    }
  }, [template, loadedId, replaceAll]);

  // The store still holds the last opened template until replaceAll ran, the
  // editor waits for it so it never shows or saves an old copy.
  if (!template || loadedId !== template.id) {
    return <ImageEditorSkeleton hint={cachedHint || storedHint} />;
  }

  return (
    <>
      <Head>
        <title>{template.name} - Image Editor - Kite</title>
      </Head>
      <ImageEditor />
    </>
  );
}
