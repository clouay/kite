import React, { useLayoutEffect, useRef } from "react";
import env from "@/lib/env/client";
import { Layer } from "@/lib/types/image.gen";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { XIcon } from "lucide-react";
import { measureSpotlightBounds } from "./OnboardingSpotlight";
import {
  OnboardingCategory,
  OnboardingSection,
  OnboardingTrack,
} from "./types";

interface Props {
  track: OnboardingTrack;
  sections: OnboardingSection[];
  categories: OnboardingCategory[];
  currentIndex: number;
  targetElement: HTMLElement | null;
  missingLayerType: Layer["type"] | null;
  onSelectIndex: (idx: number) => void;
  onSwitchTrack: (track: OnboardingTrack) => void;
  onAddMissingLayer: (type: Layer["type"]) => void;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
}

const LAYER_LABELS: Record<Layer["type"], string> = {
  background: "background",
  shape: "shape",
  line: "line",
  draw: "draw",
  text: "text",
  image: "image",
  progress_bar: "progress bar",
  badge: "badge",
  repeater: "repeater",
};

type Side = "right" | "left" | "bottom" | "top";

function computeCardPosition(
  el: HTMLElement | null,
  preferredSide: Side | undefined,
  cardWidth: number,
  cardHeight: number
): { top: number; left: number } {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 12;
  const gap = 14;
  const minTopNavbarSafe = 56;

  const fallbackPos = {
    top: Math.max(minTopNavbarSafe, vh - cardHeight - 24),
    left: Math.max(margin, vw - cardWidth - 24),
  };

  if (!el || !el.isConnected) {
    return fallbackPos;
  }

  const { rect, clip, visible } = measureSpotlightBounds(el);
  if (rect.width <= 0 || rect.height <= 0) {
    return fallbackPos;
  }

  // Full-canvas steps dock cleanly in the bottom-right corner.
  if (rect.width > vw * 0.6 && rect.height > vh * 0.6) {
    return fallbackPos;
  }

  const anchor = visible
    ? visible
    : {
        top: Math.min(Math.max(rect.top, clip.top), clip.bottom - 1),
        left: Math.min(Math.max(rect.left, clip.left), clip.right - 1),
        width: Math.min(rect.width, Math.max(1, clip.right - clip.left)),
        height: 1,
      };
  const anchorRight = anchor.left + anchor.width;
  const anchorBottom = anchor.top + anchor.height;

  const isInsideTopNav = anchor.top < minTopNavbarSafe && clip.top < minTopNavbarSafe;
  const minTop = isInsideTopNav ? margin : minTopNavbarSafe;

  const clampY = (y: number) =>
    Math.min(Math.max(minTop, y), Math.max(minTop, vh - cardHeight - margin));
  const clampX = (x: number) =>
    Math.min(Math.max(margin, x), Math.max(margin, vw - cardWidth - margin));

  const order: Side[] = preferredSide
    ? [
        preferredSide,
        ...(["right", "left", "bottom", "top"] as Side[]).filter(
          (s) => s !== preferredSide
        ),
      ]
    : ["right", "left", "bottom", "top"];

  for (const side of order) {
    if (side === "right") {
      const left = anchorRight + gap;
      if (left + cardWidth <= vw - margin) {
        return { top: clampY(anchor.top), left };
      }
    } else if (side === "left") {
      const left = anchor.left - cardWidth - gap;
      if (left >= margin) {
        return { top: clampY(anchor.top), left };
      }
    } else if (side === "bottom") {
      const top = anchorBottom + gap;
      if (top + cardHeight <= vh - margin) {
        return { top: Math.max(minTop, top), left: clampX(anchor.left) };
      }
    } else if (side === "top") {
      const top = anchor.top - cardHeight - gap;
      if (top >= minTop) {
        return { top, left: clampX(anchor.left) };
      }
    }
  }

  return fallbackPos;
}

export default function OnboardingFloatingCard({
  track,
  sections,
  categories,
  currentIndex,
  targetElement,
  missingLayerType,
  onSelectIndex,
  onSwitchTrack,
  onAddMissingLayer,
  onBack,
  onNext,
  onClose,
}: Props) {
  const cardRef = useRef<HTMLDivElement>(null);

  const section = sections[currentIndex];
  const isFirst = currentIndex === 0;
  const isLast = currentIndex === sections.length - 1;

  useLayoutEffect(() => {
    const cardEl = cardRef.current;
    if (!cardEl) return;

    const updatePosition = () => {
      const rect = cardEl.getBoundingClientRect();
      const width = rect.width || 340;
      const height = rect.height || 230;
      const pos = computeCardPosition(
        targetElement,
        section?.target.preferredSide,
        width,
        height
      );
      cardEl.style.top = `${pos.top}px`;
      cardEl.style.left = `${pos.left}px`;
    };

    updatePosition();

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(updatePosition)
        : null;
    if (ro && targetElement) {
      ro.observe(targetElement);
    }

    window.addEventListener("scroll", updatePosition, {
      capture: true,
      passive: true,
    });
    window.addEventListener("resize", updatePosition, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener("scroll", updatePosition, { capture: true });
      window.removeEventListener("resize", updatePosition);
    };
  }, [targetElement, section?.target.preferredSide, section?.id]);

  if (!section) return null;

  const docUrl = `${env.NEXT_PUBLIC_DOCS_LINK}${section.docPath}`;

  const groupedCategories = categories
    .map((cat) => ({
      category: cat,
      items: sections
        .map((item, idx) => ({ item, idx }))
        .filter((entry) => entry.item.categoryId === cat.id),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <div
      ref={cardRef}
      role="dialog"
      aria-label={section.title}
      style={{ top: 80, left: 420 }}
      className="fixed z-50 w-[340px] max-w-[calc(100vw-24px)] rounded-lg border border-border bg-popover text-popover-foreground shadow-lg p-4 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <Select
          value={String(currentIndex)}
          onValueChange={(val) => onSelectIndex(Number(val))}
        >
          <SelectTrigger className="h-7 w-auto min-w-[110px] border-border bg-background px-2 text-xs font-normal text-muted-foreground">
            <SelectValue>
              Step {currentIndex + 1} of {sections.length}
            </SelectValue>
          </SelectTrigger>
          <SelectContent className="max-h-72">
            {groupedCategories.map(({ category, items }) => (
              <SelectGroup key={category.id}>
                <SelectLabel className="text-xs font-medium text-muted-foreground">
                  {category.title}
                </SelectLabel>
                {items.map(({ item, idx }) => (
                  <SelectItem
                    key={item.id}
                    value={String(idx)}
                    className="text-xs"
                  >
                    {idx + 1}. {item.title}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              onSwitchTrack(track === "basic" ? "advanced" : "basic")
            }
            className="text-xs text-muted-foreground hover:text-foreground cursor-pointer"
          >
            {track === "basic" ? "Switch to advanced" : "Switch to basic"}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close walkthrough"
            className="text-muted-foreground hover:text-foreground p-0.5 cursor-pointer"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <h4 className="text-sm font-semibold text-foreground">
          {section.title}
        </h4>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {section.body}
        </p>
      </div>

      {section.details && (
        <div className="rounded-md bg-muted/50 px-2.5 py-1.5 text-xs text-foreground/85 font-mono leading-relaxed break-words">
          {section.details}
        </div>
      )}

      {missingLayerType && (
        <div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-7 text-xs w-full"
            onClick={() => onAddMissingLayer(missingLayerType)}
          >
            Add {LAYER_LABELS[missingLayerType]} layer to inspect settings
          </Button>
        </div>
      )}

      <div className="flex items-center justify-between pt-1 border-t border-border/50">
        <a
          href={docUrl}
          target="_blank"
          rel="noreferrer"
          className="text-xs text-primary hover:underline"
        >
          Read docs
        </a>
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2.5 text-xs"
            onClick={onBack}
            disabled={isFirst}
          >
            Back
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-7 px-3 text-xs"
            onClick={isLast ? onClose : onNext}
          >
            {isLast ? "Done" : "Next"}
          </Button>
        </div>
      </div>
    </div>
  );
}
