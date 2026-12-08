import React, { useLayoutEffect, useRef } from "react";

export interface SpotlightBounds {
  rect: DOMRect;
  clip: { top: number; left: number; right: number; bottom: number };
  visible: { top: number; left: number; width: number; height: number } | null;
}

export function measureSpotlightBounds(el: HTMLElement): SpotlightBounds {
  const rect = el.getBoundingClientRect();
  let top = 0;
  let left = 0;
  let right = window.innerWidth;
  let bottom = window.innerHeight;

  let parent: HTMLElement | null = el.parentElement;
  while (parent && parent !== document.documentElement) {
    const style = window.getComputedStyle(parent);
    const clipsY = /(auto|scroll|hidden|clip)/.test(style.overflowY);
    const clipsX = /(auto|scroll|hidden|clip)/.test(style.overflowX);
    if (clipsY || clipsX) {
      const pRect = parent.getBoundingClientRect();
      if (clipsY) {
        top = Math.max(top, pRect.top);
        bottom = Math.min(bottom, pRect.bottom);
      }
      if (clipsX) {
        left = Math.max(left, pRect.left);
        right = Math.min(right, pRect.right);
      }
    }
    parent = parent.parentElement;
  }

  const visLeft = Math.max(rect.left, left);
  const visRight = Math.min(rect.right, right);
  const visTop = Math.max(rect.top, top);
  const visBottom = Math.min(rect.bottom, bottom);
  const visW = visRight - visLeft;
  const visH = visBottom - visTop;

  return {
    rect,
    clip: { top, left, right, bottom },
    visible:
      visW > 0 && visH > 0
        ? { top: visTop, left: visLeft, width: visW, height: visH }
        : null,
  };
}

interface Props {
  targetElement: HTMLElement | null;
}

export default function OnboardingSpotlight({ targetElement }: Props) {
  const clipRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const clipEl = clipRef.current;
    const ringEl = ringRef.current;
    if (!clipEl || !ringEl) return;

    const update = () => {
      if (!targetElement || !targetElement.isConnected) {
        clipEl.style.display = "none";
        return;
      }

      const { rect, clip, visible } = measureSpotlightBounds(targetElement);
      if (rect.width <= 0 || rect.height <= 0 || !visible) {
        clipEl.style.display = "none";
        return;
      }

      const pad = 3;
      const outerTop = Math.max(clip.top, rect.top - pad);
      const outerBottom = Math.min(clip.bottom, rect.bottom + pad);
      const outerLeft = Math.max(0, Math.min(clip.left, rect.left) - pad);
      const outerRight = Math.min(
        window.innerWidth,
        Math.max(clip.right, rect.right) + pad
      );

      const outerW = outerRight - outerLeft;
      const outerH = outerBottom - outerTop;

      if (outerW <= 0 || outerH <= 0) {
        clipEl.style.display = "none";
        return;
      }

      clipEl.style.display = "block";
      clipEl.style.top = `${outerTop}px`;
      clipEl.style.left = `${outerLeft}px`;
      clipEl.style.width = `${outerW}px`;
      clipEl.style.height = `${outerH}px`;

      ringEl.style.top = `${rect.top - pad - outerTop}px`;
      ringEl.style.left = `${rect.left - pad - outerLeft}px`;
      ringEl.style.width = `${rect.width + pad * 2}px`;
      ringEl.style.height = `${rect.height + pad * 2}px`;
    };

    update();

    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(update)
        : null;
    if (ro && targetElement) {
      ro.observe(targetElement);
      if (targetElement.parentElement) {
        ro.observe(targetElement.parentElement);
      }
    }

    window.addEventListener("scroll", update, { capture: true, passive: true });
    window.addEventListener("resize", update, { passive: true });

    return () => {
      ro?.disconnect();
      window.removeEventListener("scroll", update, { capture: true });
      window.removeEventListener("resize", update);
    };
  }, [targetElement]);

  return (
    <div
      ref={clipRef}
      aria-hidden="true"
      className="pointer-events-none fixed z-40 overflow-hidden"
      style={{ display: "none" }}
    >
      <div
        ref={ringRef}
        className="absolute rounded-md border-2 border-primary bg-primary/[0.04]"
      />
    </div>
  );
}
