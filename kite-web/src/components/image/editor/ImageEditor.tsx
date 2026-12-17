import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import ImageNav from "./ImageNav";
import ImageMenu, { ImageMenuTab } from "./ImageMenu";
import ImageCanvas, { ImageCanvasApi } from "./ImageCanvas";
import ImageMobileBottomBar from "./ImageMobileBottomBar";
import ImageMobileDrawBar from "./ImageMobileDrawBar";
import {
  ImageAddLayerDrawer,
  ImageDrawToolsDrawer,
  ImageLayersDrawer,
  ImagePropertiesDrawer,
  ImageSettingsDrawer,
  ImageTemplatesDrawer,
} from "./ImageMobileDrawers";
import { saveImageEditorSkeletonHint } from "./ImageEditorSkeleton";
import {
  hasUnsavedDrawChanges,
  normalizeImageFormat,
  useImageEditorStore,
} from "@/lib/image/state";
import { useAppId } from "@/lib/hooks/params";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { useImageTemplateUpdateMutation } from "@/lib/api/mutations";
import { toast } from "sonner";
import { useUnsavedChangesWarning } from "@/lib/hooks/exit";
import UnsavedChangesDialog from "@/components/common/UnsavedChangesDialog";
import VersionHistory from "@/components/common/VersionHistory";
import {
  saveErrorMessage,
  useEditorSession,
  useSaveBase,
  useVersionHistory,
} from "@/lib/hooks/versionHistory";
import { cn } from "@/lib/utils";
import { EDITOR_FONT_VARIABLE_CLASSES } from "@/lib/image/editorFontVars";
import {
  CanvasInteractionMode,
  loadCanvasInteractionMode,
  saveCanvasInteractionMode,
} from "@/lib/image/interactionMode";
import { setPhotoColorsAppId } from "@/lib/image/photoColors";

export default function ImageEditor() {
  const appId = useAppId();
  const isMobile = useIsMobile();
  const canvasRef = useRef<ImageCanvasApi>(null);

  useEffect(() => {
    const classes = EDITOR_FONT_VARIABLE_CLASSES.split(/\s+/).filter(Boolean);
    document.documentElement.classList.add(...classes);
    return () => {
      document.documentElement.classList.remove(...classes);
    };
  }, []);

  const templateId = useImageEditorStore((s) => s.template.id);
  const templateVersion = useImageEditorStore((s) => s.template.version);
  const templateState = useImageEditorStore((s) => s.template);
  const setTemplateVersion = useImageEditorStore((s) => s.setTemplateVersion);
  const layerCount = useImageEditorStore(
    (s) => s.template.data?.layers?.length ?? 0
  );
  const selectedLayerId = useImageEditorStore((s) => s.selectedLayerId);
  const setSelectedLayerId = useImageEditorStore((s) => s.setSelectedLayerId);
  const hasUnsavedChanges = useImageEditorStore((s) => s.hasUnsavedChanges);
  const hasPendingDrawChanges = useImageEditorStore((s) =>
    hasUnsavedDrawChanges(s.drawSession)
  );
  const effectiveHasUnsavedChanges = hasUnsavedChanges || hasPendingDrawChanges;
  const setHasUnsavedChanges = useImageEditorStore(
    (s) => s.setHasUnsavedChanges
  );
  const undo = useImageEditorStore((s) => s.undo);
  const redo = useImageEditorStore((s) => s.redo);
  const canUndo = useImageEditorStore((s) => s.canUndo());
  const canRedo = useImageEditorStore((s) => s.canRedo());
  const drawSessionActive = useImageEditorStore((s) => s.drawSession.active);
  const startDrawMode = useImageEditorStore((s) => s.startDrawMode);
  const [unsavedDialogOpen, setUnsavedDialogOpen] = useState(false);
  const [mobilePropsOpen, setMobilePropsOpen] = useState(false);
  const [mobileLayersOpen, setMobileLayersOpen] = useState(false);
  const [mobileAddOpen, setMobileAddOpen] = useState(false);
  const [mobileTemplatesOpen, setMobileTemplatesOpen] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [mobileDrawToolsOpen, setMobileDrawToolsOpen] = useState(false);
  const [menuTab, setMenuTab] = useState<ImageMenuTab>("layers");
  const [forceAdvancedOpen, setForceAdvancedOpen] = useState(false);
  const [interactionMode, setInteractionMode] =
    useState<CanvasInteractionMode>("select");

  useEffect(() => {
    setInteractionMode(loadCanvasInteractionMode());
  }, []);

  const handleInteractionModeChange = useCallback(
    (mode: CanvasInteractionMode) => {
      setInteractionMode(mode);
      saveCanvasInteractionMode(mode);
    },
    []
  );

  const editorSession = useEditorSession();
  const base = useSaveBase(templateVersion);
  const prevTemplateIdRef = useRef(templateId);
  const restorePending = useRef(false);

  useEffect(() => {
    if (prevTemplateIdRef.current !== templateId) {
      prevTemplateIdRef.current = templateId;
      base.current = templateVersion;
      restorePending.current = false;
    }
  }, [templateId, templateVersion, base]);

  const updateMutation = useImageTemplateUpdateMutation(appId, templateId);

  useEffect(() => {
    setPhotoColorsAppId(appId);
    return () => setPhotoColorsAppId(null);
  }, [appId]);

  useEffect(() => {
    if (drawSessionActive) {
      setMobilePropsOpen(false);
      setMobileLayersOpen(false);
      setMobileAddOpen(false);
      setMobileTemplatesOpen(false);
      setMobileSettingsOpen(false);
    } else {
      setMobileDrawToolsOpen(false);
    }
  }, [drawSessionActive]);

  // Resolves to whether the template was saved. apiRequest doesn't throw for
  // API errors, so the response has to be checked.
  const handleSave = useCallback(async (): Promise<boolean> => {
    try {
      const storeState = useImageEditorStore.getState();
      if (storeState.drawSession.active) {
        storeState.commitDrawSession();
      }
      const currentTemplate = useImageEditorStore.getState().template;
      const res = await updateMutation.mutateAsync({
        name: currentTemplate.name,
        description: currentTemplate.description,
        width: currentTemplate.width,
        height: currentTemplate.height,
        format: normalizeImageFormat(currentTemplate.format),
        data: currentTemplate.data,
        sample_data: currentTemplate.sample_data,
        editor_session: restorePending.current ? undefined : editorSession,
        base_version: base.current ?? undefined,
      });
      if (!res.success) {
        if (res.error.code === "item_outdated") base.current = null;
        toast.error(saveErrorMessage("image template", res.error));
        return false;
      }
      const wasRestore = restorePending.current;
      restorePending.current = false;
      base.current = res.data.version;
      setTemplateVersion(res.data.version);
      if (useImageEditorStore.getState().template === currentTemplate) {
        setHasUnsavedChanges(false);
      }
      saveImageEditorSkeletonHint(currentTemplate);
      toast.success(wasRestore ? "Version restored." : "Image template saved.");
      return true;
    } catch (e: any) {
      toast.error(`Failed to save template: ${e.message || e}`);
      return false;
    }
  }, [
    updateMutation,
    setHasUnsavedChanges,
    setTemplateVersion,
    editorSession,
    base,
  ]);

  const versionTarget = useMemo(
    () => ({ appId, type: "image_template" as const, id: templateId }),
    [appId, templateId]
  );
  const history = useVersionHistory({
    target: versionTarget,
    hasUnsavedChanges: effectiveHasUnsavedChanges,
    apply: useCallback(
      (content: Record<string, any>) => {
        useImageEditorStore.getState().applyVersionContent(content);
        restorePending.current = true;
        void handleSave();
      },
      [handleSave]
    ),
  });
  const { resetUndoChain } = history;

  useEffect(() => {
    if (!restorePending.current && effectiveHasUnsavedChanges) {
      resetUndoChain();
    }
  }, [effectiveHasUnsavedChanges, templateState, resetUndoChain]);

  const leave = useUnsavedChangesWarning(effectiveHasUnsavedChanges);

  const doExit = useCallback(() => {
    leave({
      pathname: "/apps/[appId]/images",
      query: { appId },
    });
  }, [leave, appId]);

  const handleExitRequest = useCallback(() => {
    if (effectiveHasUnsavedChanges) {
      setUnsavedDialogOpen(true);
    } else {
      doExit();
    }
  }, [effectiveHasUnsavedChanges, doExit]);

  const handleLayerTap = useCallback(
    (id: string) => {
      if (isMobile) {
        if (selectedLayerId === id) {
          setMobilePropsOpen(true);
        } else {
          setSelectedLayerId(id);
        }
      } else {
        setSelectedLayerId(id);
      }
    },
    [isMobile, selectedLayerId, setSelectedLayerId]
  );

  const handleDeselect = useCallback(() => {
    setSelectedLayerId(null);
    setMobilePropsOpen(false);
  }, [setSelectedLayerId]);

  const handleFitView = useCallback(() => {
    canvasRef.current?.fitView();
  }, []);

  return (
    <>
      {/* Keep toasts below the nav bar on mobile */}
      <style jsx global>{`
        @media (max-width: 767px) {
          [data-sonner-toaster][data-y-position="top"] {
            top: 56px !important;
            --offset: 56px !important;
          }
        }
      `}</style>
      <div
        className={cn(
          "flex flex-col h-[100dvh] w-full overflow-hidden bg-background",
          EDITOR_FONT_VARIABLE_CLASSES
        )}
      >
        <ImageNav
          hasUnsavedChanges={effectiveHasUnsavedChanges}
          isSaving={updateMutation.isPending}
          onSave={handleSave}
          onExit={handleExitRequest}
          history={
            <VersionHistory
              history={history}
              isSaving={updateMutation.isPending}
            />
          }
        />

        <div className="flex flex-auto min-h-0 overflow-hidden relative">
          <ImageMenu
            selectedLayerId={selectedLayerId}
            onSelectLayer={setSelectedLayerId}
            activeTab={menuTab}
            onTabChange={setMenuTab}
            forceAdvancedOpen={forceAdvancedOpen}
          />

          <div className="flex-auto min-h-0 relative pb-14 md:pb-0">
            <ImageCanvas
              apiRef={canvasRef}
              onLayerTap={isMobile ? handleLayerTap : undefined}
              interactionMode={isMobile ? "select" : interactionMode}
              onInteractionModeChange={handleInteractionModeChange}
            />
            <ImageMobileDrawBar
              hidden={mobileDrawToolsOpen}
              onOpenTools={() => setMobileDrawToolsOpen(true)}
              onFitView={handleFitView}
            />
          </div>

          <ImageMobileBottomBar
            selectedLayerId={selectedLayerId}
            hidden={
              drawSessionActive ||
              mobilePropsOpen ||
              mobileLayersOpen ||
              mobileAddOpen ||
              mobileTemplatesOpen ||
              mobileSettingsOpen
            }
            onAddLayer={() => setMobileAddOpen(true)}
            onEditSelection={() => setMobilePropsOpen(true)}
            onDeselect={handleDeselect}
            onOpenLayers={() => setMobileLayersOpen(true)}
            onOpenCanvasSettings={() => setMobileSettingsOpen(true)}
            onOpenTemplates={() => setMobileTemplatesOpen(true)}
            onStartDraw={() =>
              startDrawMode({ targetLayerId: null, tool: "draw" })
            }
            onFitView={handleFitView}
            onUndo={undo}
            onRedo={redo}
            canUndo={canUndo}
            canRedo={canRedo}
            layerCount={layerCount}
          />

          <ImageLayersDrawer
            open={mobileLayersOpen}
            onOpenChange={setMobileLayersOpen}
            onSelectLayer={(id) => {
              setSelectedLayerId(id);
              setMobileLayersOpen(false);
              setMobilePropsOpen(true);
            }}
            onSwitchToAdd={() => {
              setMobileLayersOpen(false);
              setMobileAddOpen(true);
            }}
            onSwitchToSettings={() => {
              setMobileLayersOpen(false);
              setMobileSettingsOpen(true);
            }}
          />

          <ImageAddLayerDrawer
            open={mobileAddOpen}
            onOpenChange={setMobileAddOpen}
            onLayerAdded={(id) => setSelectedLayerId(id)}
          />

          <ImagePropertiesDrawer
            selectedLayerId={selectedLayerId}
            open={mobilePropsOpen && !!selectedLayerId}
            onOpenChange={setMobilePropsOpen}
          />

          <ImageTemplatesDrawer
            open={mobileTemplatesOpen}
            onOpenChange={setMobileTemplatesOpen}
          />

          <ImageSettingsDrawer
            open={mobileSettingsOpen}
            onOpenChange={setMobileSettingsOpen}
          />

          <ImageDrawToolsDrawer
            open={mobileDrawToolsOpen && drawSessionActive}
            onOpenChange={setMobileDrawToolsOpen}
          />
        </div>

        <UnsavedChangesDialog
          open={unsavedDialogOpen}
          onOpenChange={setUnsavedDialogOpen}
          onSaveAndExit={async () => {
            if (!(await handleSave())) return;
            setUnsavedDialogOpen(false);
            doExit();
          }}
          onDiscardAndExit={() => {
            setUnsavedDialogOpen(false);
            doExit();
          }}
          isSaving={updateMutation.isPending}
        />
      </div>
    </>
  );
}
