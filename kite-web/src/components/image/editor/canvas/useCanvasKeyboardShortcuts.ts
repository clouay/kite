import { useCallback, useEffect, useRef } from "react";
import { CanvasInteractionMode } from "@/lib/image/interactionMode";
import { useImageEditorStore } from "@/lib/image/state";
import { Layer } from "@/lib/types/image.gen";
import { ImageTemplate } from "@/lib/types/wire.gen";

interface UseCanvasKeyboardShortcutsProps {
  drawSessionActive: boolean;
  selectedLayerId: string | null;
  selectedLayerIds: string[];
  template: ImageTemplate;
  setSpacePanning: (panning: boolean) => void;
  selectInteractionMode: (mode: CanvasInteractionMode) => void;
  setDrawPanning: (panning: boolean) => void;
  toggleDrawPanning: () => void;
  commitDrawSession: () => void;
}

export function useCanvasKeyboardShortcuts({
  drawSessionActive,
  selectedLayerId,
  selectedLayerIds,
  template,
  setSpacePanning,
  selectInteractionMode,
  setDrawPanning,
  toggleDrawPanning,
  commitDrawSession,
}: UseCanvasKeyboardShortcutsProps) {
  const duplicateLayer = useImageEditorStore((s) => s.duplicateLayer);
  const duplicateLayers = useImageEditorStore((s) => s.duplicateLayers);
  const copyLayers = useImageEditorStore((s) => s.copyLayers);
  const pasteLayers = useImageEditorStore((s) => s.pasteLayers);
  const removeLayers = useImageEditorStore((s) => s.removeLayers);
  const reorderLayer = useImageEditorStore((s) => s.reorderLayer);
  const groupLayers = useImageEditorStore((s) => s.groupLayers);
  const ungroupLayers = useImageEditorStore((s) => s.ungroupLayers);
  const updateLayersTransient = useImageEditorStore(
    (s) => s.updateLayersTransient
  );
  const setSelectedLayerId = useImageEditorStore((s) => s.setSelectedLayerId);
  const selectAllLayers = useImageEditorStore((s) => s.selectAllLayers);

  const nudgeSnapshotRef = useRef<ImageTemplate | null>(null);
  const nudgeTimerRef = useRef<NodeJS.Timeout | null>(null);

  const commitNudge = useCallback(() => {
    if (nudgeTimerRef.current) {
      clearTimeout(nudgeTimerRef.current);
      nudgeTimerRef.current = null;
    }
    if (nudgeSnapshotRef.current) {
      const snap = nudgeSnapshotRef.current;
      nudgeSnapshotRef.current = null;
      const current = useImageEditorStore.getState().template;
      if (JSON.stringify(snap) !== JSON.stringify(current)) {
        useImageEditorStore.setState((state) => ({
          hasUnsavedChanges: true,
          history: {
            past: [...state.history.past.slice(-50), snap],
            future: [],
          },
        }));
      }
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.tagName === "SELECT" ||
          activeEl.isContentEditable)
      ) {
        return;
      }

      if (e.code === "Space") {
        if (drawSessionActive) {
          e.preventDefault();
        }
        if (!e.repeat) {
          setSpacePanning(true);
        }
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        const lower = e.key.toLowerCase();
        if (lower === "v") {
          if (drawSessionActive) {
            e.preventDefault();
            setDrawPanning(false);
            commitDrawSession();
          }
          selectInteractionMode("select");
          return;
        }
        if (lower === "h") {
          if (drawSessionActive) {
            e.preventDefault();
            toggleDrawPanning();
            return;
          }
          selectInteractionMode("pan");
          return;
        }
      }

      if (drawSessionActive) {
        const lowerKey = e.key.toLowerCase();
        if ((e.ctrlKey || e.metaKey) && lowerKey === "z") {
          e.preventDefault();
          const store = useImageEditorStore.getState();
          if (e.shiftKey) {
            if (store.drawSession.redoStack.length > 0) {
              store.redoDrawStroke();
            }
          } else if (store.drawSession.undoStack.length > 0) {
            store.undoDrawStroke();
          }
          return;
        }
        if ((e.ctrlKey || e.metaKey) && lowerKey === "y") {
          e.preventDefault();
          const store = useImageEditorStore.getState();
          if (store.drawSession.redoStack.length > 0) {
            store.redoDrawStroke();
          }
          return;
        }
        return;
      }

      if (e.key === "Escape") {
        setSelectedLayerId(null);
        return;
      }

      const lowerKey = e.key.toLowerCase();

      if ((e.ctrlKey || e.metaKey) && lowerKey === "a") {
        e.preventDefault();
        selectAllLayers();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && lowerKey === "c") {
        if (window.getSelection()?.toString()) return;
        const targetIds =
          selectedLayerIds.length > 0
            ? selectedLayerIds
            : selectedLayerId && selectedLayerId !== "canvas"
            ? [selectedLayerId]
            : [];
        if (targetIds.length > 0) {
          e.preventDefault();
          copyLayers(targetIds);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && lowerKey === "v") {
        e.preventDefault();
        pasteLayers();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && lowerKey === "g") {
        e.preventDefault();
        if (e.shiftKey) {
          ungroupLayers(selectedLayerIds);
        } else if (selectedLayerIds.length >= 2) {
          groupLayers(selectedLayerIds);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && lowerKey === "z") {
        e.preventDefault();
        commitNudge();
        if (e.shiftKey) {
          if (useImageEditorStore.getState().canRedo()) {
            useImageEditorStore.getState().redo();
          }
        } else {
          if (useImageEditorStore.getState().canUndo()) {
            useImageEditorStore.getState().undo();
          }
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && lowerKey === "y") {
        e.preventDefault();
        commitNudge();
        if (useImageEditorStore.getState().canRedo()) {
          useImageEditorStore.getState().redo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && lowerKey === "d") {
        if (selectedLayerIds.length > 1) {
          e.preventDefault();
          duplicateLayers(selectedLayerIds);
        } else if (selectedLayerId && selectedLayerId !== "canvas") {
          e.preventDefault();
          duplicateLayer(selectedLayerId);
        }
        return;
      }

      if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedLayerIds.length > 1) {
          e.preventDefault();
          removeLayers(selectedLayerIds);
          return;
        }
      }

      if (
        (e.key === "[" || e.key === "]") &&
        selectedLayerIds.length <= 1 &&
        selectedLayerId
      ) {
        const idx = template.data.layers.findIndex(
          (l: Layer) => l.id === selectedLayerId
        );
        if (idx !== -1) {
          e.preventDefault();
          if (e.key === "[" && idx > 0) {
            reorderLayer(selectedLayerId, idx - 1);
          } else if (e.key === "]" && idx < template.data.layers.length - 1) {
            reorderLayer(selectedLayerId, idx + 1);
          }
        }
        return;
      }

      if (
        e.key === "ArrowUp" ||
        e.key === "ArrowDown" ||
        e.key === "ArrowLeft" ||
        e.key === "ArrowRight"
      ) {
        const targetIds =
          selectedLayerIds.length > 0
            ? selectedLayerIds
            : selectedLayerId && selectedLayerId !== "canvas"
            ? [selectedLayerId]
            : [];
        const targetSet = new Set(targetIds);
        const movable = template.data.layers.filter(
          (l: Layer) => targetSet.has(l.id) && !l.locked
        );
        if (movable.length > 0) {
          e.preventDefault();
          if (!nudgeSnapshotRef.current) {
            nudgeSnapshotRef.current = JSON.parse(
              JSON.stringify(template)
            ) as ImageTemplate;
          }
          const step = e.shiftKey ? 10 : 1;
          let dx = 0;
          let dy = 0;
          if (e.key === "ArrowUp") dy = -step;
          if (e.key === "ArrowDown") dy = step;
          if (e.key === "ArrowLeft") dx = -step;
          if (e.key === "ArrowRight") dx = step;

          const updates: Record<string, Partial<Layer>> = {};
          for (const l of movable) {
            updates[l.id] = { x: l.x + dx, y: l.y + dy };
          }
          updateLayersTransient(updates);

          if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
          nudgeTimerRef.current = setTimeout(() => {
            commitNudge();
          }, 500);
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        setSpacePanning(false);
      }
    };

    const handleBlur = () => setSpacePanning(false);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("blur", handleBlur);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("blur", handleBlur);
      if (nudgeTimerRef.current) clearTimeout(nudgeTimerRef.current);
    };
  }, [
    drawSessionActive,
    selectedLayerId,
    selectedLayerIds,
    template,
    duplicateLayer,
    duplicateLayers,
    copyLayers,
    pasteLayers,
    removeLayers,
    reorderLayer,
    groupLayers,
    ungroupLayers,
    updateLayersTransient,
    setSelectedLayerId,
    selectAllLayers,
    commitNudge,
    setSpacePanning,
    selectInteractionMode,
    setDrawPanning,
    toggleDrawPanning,
    commitDrawSession,
  ]);
}
