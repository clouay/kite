import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useImageEditorStore } from "@/lib/image/state";
import { Layer } from "@/lib/types/image.gen";
import { createLayerFromPreset } from "../editor/layers";
import { ImageMenuTab } from "../editor/ImageMenu";
import OnboardingFloatingCard from "./OnboardingFloatingCard";
import OnboardingSpotlight from "./OnboardingSpotlight";
import OnboardingTrackDialog from "./OnboardingTrackDialog";
import {
  BASIC_ONBOARDING_SECTIONS,
  ONBOARDING_CATEGORIES,
  ONBOARDING_SECTIONS,
} from "./curriculum";
import { markOnboardingSectionComplete, saveOnboardingTrack } from "./storage";
import { OnboardingTrack } from "./types";

interface Props {
  pickerOpen: boolean;
  onPickerOpenChange: (open: boolean) => void;
  activeTrack: OnboardingTrack | null;
  onTrackChange: (track: OnboardingTrack | null) => void;
  onSetMenuTab: (tab: ImageMenuTab) => void;
  onSelectLayer: (id: string | null) => void;
  onSetForceAdvanced: (open: boolean) => void;
}

export default function ImageOnboardingTour({
  pickerOpen,
  onPickerOpenChange,
  activeTrack,
  onTrackChange,
  onSetMenuTab,
  onSelectLayer,
  onSetForceAdvanced,
}: Props) {
  const template = useImageEditorStore((s) => s.template);
  const addLayer = useImageEditorStore((s) => s.addLayer);
  const layers = template.data.layers;

  const [stepIndex, setStepIndex] = useState(0);
  const [targetElement, setTargetElement] = useState<HTMLElement | null>(null);
  const [missingLayerType, setMissingLayerType] = useState<
    Layer["type"] | null
  >(null);
  const [activeSelector, setActiveSelector] = useState<string | null>(null);

  const trackSections = useMemo(() => {
    if (activeTrack === "basic") return BASIC_ONBOARDING_SECTIONS;
    return ONBOARDING_SECTIONS;
  }, [activeTrack]);

  const currentSection = activeTrack ? trackSections[stepIndex] : undefined;

  const handleSelectTrack = useCallback(
    (track: OnboardingTrack) => {
      saveOnboardingTrack(track);
      onPickerOpenChange(false);
      setStepIndex(0);
      onTrackChange(track);
    },
    [onPickerOpenChange, onTrackChange]
  );

  const handleSwitchTrack = useCallback(
    (nextTrack: OnboardingTrack) => {
      const currentId = currentSection?.id;
      const nextList =
        nextTrack === "basic" ? BASIC_ONBOARDING_SECTIONS : ONBOARDING_SECTIONS;
      const matchedIdx = currentId
        ? nextList.findIndex((s) => s.id === currentId)
        : -1;
      saveOnboardingTrack(nextTrack);
      setStepIndex(matchedIdx >= 0 ? matchedIdx : 0);
      onTrackChange(nextTrack);
    },
    [currentSection?.id, onTrackChange]
  );

  const handleCloseTour = useCallback(() => {
    onTrackChange(null);
    onSetForceAdvanced(false);
    setTargetElement(null);
    setActiveSelector(null);
  }, [onTrackChange, onSetForceAdvanced]);

  const handleAddMissingLayer = useCallback(
    (layerType: Layer["type"]) => {
      const newLayer = createLayerFromPreset(layerType, template);
      if (!newLayer) return;
      addLayer(newLayer);
      const newId = useImageEditorStore.getState().selectedLayerId;
      if (newId) onSelectLayer(newId);
    },
    [template, addLayer, onSelectLayer]
  );

  // Sync editor tabs, layer selection, and Advanced Settings when changing steps.
  useEffect(() => {
    if (!currentSection) {
      setTargetElement(null);
      setActiveSelector(null);
      setMissingLayerType(null);
      return;
    }

    markOnboardingSectionComplete(currentSection.id);

    const { target } = currentSection;
    let resolvedSelector = target.selector;
    let missingType: Layer["type"] | null = null;

    if (target.selectCanvas) {
      onSelectLayer("canvas");
      onSetForceAdvanced(!!target.openAdvanced);
    } else if (target.layerType) {
      const matchingLayer = layers.find((l) => l.type === target.layerType);
      if (matchingLayer) {
        onSelectLayer(matchingLayer.id);
        onSetForceAdvanced(!!target.openAdvanced);
      } else {
        missingType = target.layerType;
        onSelectLayer(null);
        onSetMenuTab("add");
        onSetForceAdvanced(false);
        resolvedSelector =
          target.fallbackSelector || `add-preset-${target.layerType}`;
      }
    } else if (target.anyLayer) {
      const targetLayer =
        layers.find((l) => l.type !== "background") || layers[0];
      if (targetLayer) {
        onSelectLayer(targetLayer.id);
        onSetForceAdvanced(!!target.openAdvanced);
      } else {
        onSelectLayer(null);
        onSetMenuTab("add");
        onSetForceAdvanced(false);
        resolvedSelector = target.fallbackSelector || "add-preset-shape";
      }
    } else if (target.menuTab) {
      onSelectLayer(null);
      onSetMenuTab(target.menuTab);
      onSetForceAdvanced(false);
    } else {
      onSetForceAdvanced(false);
    }

    setMissingLayerType(missingType);
    setActiveSelector(resolvedSelector);
  }, [
    currentSection,
    layers,
    onSelectLayer,
    onSetMenuTab,
    onSetForceAdvanced,
  ]);

  // Resolve target DOM element cleanly once tabs/panels mount and scroll into view.
  useEffect(() => {
    if (!activeTrack || !activeSelector) {
      setTargetElement(null);
      return;
    }

    let rafId = 0;
    let lastScrolledEl: HTMLElement | null = null;

    const findElement = (): HTMLElement | null => {
      const primary = document.querySelector<HTMLElement>(
        `[data-onboarding="${activeSelector}"]`
      );
      if (primary) return primary;
      if (currentSection?.target.fallbackSelector) {
        return document.querySelector<HTMLElement>(
          `[data-onboarding="${currentSection.target.fallbackSelector}"]`
        );
      }
      return null;
    };

    const resolveTarget = () => {
      const el = findElement();
      setTargetElement(el);
      if (el && lastScrolledEl !== el) {
        lastScrolledEl = el;
        el.scrollIntoView({ block: "nearest", inline: "nearest" });
      }
    };

    rafId = requestAnimationFrame(() => {
      rafId = requestAnimationFrame(resolveTarget);
    });

    const mo =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(resolveTarget)
        : null;
    mo?.observe(document.body, { childList: true, subtree: true });

    return () => {
      cancelAnimationFrame(rafId);
      mo?.disconnect();
    };
  }, [activeTrack, activeSelector, currentSection?.target.fallbackSelector]);

  // Keyboard navigation while tour card is open.
  useEffect(() => {
    if (!activeTrack) return;

    function onKeyDown(e: KeyboardEvent) {
      const el = e.target as HTMLElement | null;
      const inInput =
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.tagName === "SELECT" ||
          el.isContentEditable);

      if (e.key === "Escape") {
        e.preventDefault();
        handleCloseTour();
        return;
      }
      if (inInput) return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        setStepIndex((idx) => Math.min(trackSections.length - 1, idx + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setStepIndex((idx) => Math.max(0, idx - 1));
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTrack, trackSections.length, handleCloseTour]);

  return (
    <>
      <OnboardingTrackDialog
        open={pickerOpen}
        onOpenChange={onPickerOpenChange}
        basicTotal={BASIC_ONBOARDING_SECTIONS.length}
        advancedTotal={ONBOARDING_SECTIONS.length}
        onSelectTrack={handleSelectTrack}
      />

      {activeTrack && currentSection && (
        <>
          <OnboardingSpotlight targetElement={targetElement} />
          <OnboardingFloatingCard
            track={activeTrack}
            sections={trackSections}
            categories={ONBOARDING_CATEGORIES}
            currentIndex={stepIndex}
            targetElement={targetElement}
            missingLayerType={missingLayerType}
            onSelectIndex={setStepIndex}
            onSwitchTrack={handleSwitchTrack}
            onAddMissingLayer={handleAddMissingLayer}
            onBack={() => setStepIndex((idx) => Math.max(0, idx - 1))}
            onNext={() =>
              setStepIndex((idx) => Math.min(trackSections.length - 1, idx + 1))
            }
            onClose={handleCloseTour}
          />
        </>
      )}
    </>
  );
}
