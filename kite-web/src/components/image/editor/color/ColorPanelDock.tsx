import React, { useEffect, useRef, useState } from "react";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { PANEL_HEIGHT_KEY } from "./colorUtils";
import { useColorPanel } from "./ColorPanelContext";
import { ColorPanelBody } from "./ColorPanelBody";

const MIN_PANEL_HEIGHT = 240;
const MIN_CONTENT_HEIGHT = 160;

export function ColorPanelDock() {
  const ctx = useColorPanel();
  const panelRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | null>(null);
  const [isResizing, setIsResizing] = useState(false);

  useEffect(() => {
    const stored = Number(localStorage.getItem(PANEL_HEIGHT_KEY));
    if (stored > 0) setHeight(stored);
  }, []);

  const open = !!ctx?.open;
  const target = ctx?.target;
  const close = ctx?.close;

  // Keep last active target visible while the 300ms slide-down animation runs.
  const lastTargetRef = useRef(target);
  if (target) {
    lastTargetRef.current = target;
  }
  const displayTarget = target || lastTargetRef.current;

  const onResizeStart = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const startY = e.clientY;
    const panel = panelRef.current;
    if (!panel) return;
    const startH = panel.offsetHeight;
    const parent = panel.parentElement;
    const max = parent
      ? Math.max(160, parent.clientHeight - MIN_CONTENT_HEIGHT)
      : 640;
    const min = Math.min(MIN_PANEL_HEIGHT, max);

    setIsResizing(true);
    document.body.style.cursor = "row-resize";
    document.body.style.userSelect = "none";
    panel.style.transition = "none";

    let lastH = startH;

    const onMove = (ev: PointerEvent) => {
      const delta = startY - ev.clientY;
      lastH = Math.round(Math.max(min, Math.min(max, startH + delta)));
      panel.style.height = `${lastH}px`;
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      if (panel) {
        panel.style.transition = "";
      }
      setIsResizing(false);
      setHeight(lastH);
      localStorage.setItem(PANEL_HEIGHT_KEY, String(lastH));
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const onResizeKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    const cur = panelRef.current?.offsetHeight ?? 400;
    const parent = panelRef.current?.parentElement;
    const max = parent
      ? Math.max(160, parent.clientHeight - MIN_CONTENT_HEIGHT)
      : 640;
    const min = Math.min(MIN_PANEL_HEIGHT, max);
    const next = Math.round(
      Math.max(min, Math.min(max, cur + (e.key === "ArrowUp" ? 24 : -24)))
    );
    setHeight(next);
    localStorage.setItem(PANEL_HEIGHT_KEY, String(next));
  };

  const desiredHeight = height ?? 360;

  return (
    <div
      ref={panelRef}
      role="region"
      aria-label="Color Picker"
      aria-hidden={!open}
      inert={!open}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          close?.();
        }
      }}
      style={{
        height: open
          ? `min(${desiredHeight}px, calc(100% - ${MIN_CONTENT_HEIGHT}px))`
          : "0px",
      }}
      className={cn(
        "relative z-30 flex w-full min-h-0 flex-none flex-col bg-background overflow-hidden",
        isResizing
          ? "transition-none"
          : "transition-[height] duration-300 [transition-timing-function:cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
        open
          ? "border-t border-border shadow-[0_-4px_16px_-8px_rgba(0,0,0,0.28)]"
          : "border-t-0 pointer-events-none"
      )}
    >
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize color panel"
        tabIndex={0}
        onPointerDown={onResizeStart}
        onKeyDown={onResizeKey}
        onDoubleClick={() => {
          setHeight(null);
          localStorage.removeItem(PANEL_HEIGHT_KEY);
        }}
        className="group flex h-3.5 shrink-0 cursor-row-resize touch-none items-center justify-center focus-visible:outline-none"
      >
        <span className="h-1 w-10 rounded-full bg-muted-foreground/30 transition-colors group-hover:bg-muted-foreground/60 group-focus-visible:bg-ring" />
      </div>

      <div className="flex shrink-0 items-center justify-between gap-2 px-4 pb-2 border-b border-border/40">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-semibold text-foreground">
            Color picker
          </span>
          {displayTarget?.label && (
            <span className="text-[11px] text-muted-foreground truncate font-normal">
              · {displayTarget.label}
            </span>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={close}
          aria-label="Close color panel"
          title="Close (Esc)"
          className="size-6 shrink-0 text-muted-foreground hover:text-foreground rounded-md"
        >
          <XIcon className="size-3.5" />
        </Button>
      </div>

      {displayTarget ? (
        <ColorPanelBody
          key={displayTarget.id}
          value={displayTarget.value}
          placeholder={displayTarget.placeholder}
          onChange={(next) => {
            displayTarget.onChange(next);
            displayTarget.value = next;
          }}
        />
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-1 px-6 pb-6 text-center">
          <p className="text-sm font-medium">No color selected</p>
        </div>
      )}
    </div>
  );
}
