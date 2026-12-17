import React, { useEffect, useId, useRef, useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Link2Icon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/lib/hooks/use-mobile";
import { toHexColor } from "@/lib/image/photoColors";
import {
  ColorPanelBody,
  DYNAMIC_COLOR_RE,
  DYNAMIC_KIND_LABELS,
  isDynamicColor,
  rememberRecentColor,
  useColorPanel,
  useResolvedHex,
} from "./ColorPanel";

export { toHexColor };
export { ColorPanelProvider, ColorPanelDock } from "./ColorPanel";

interface ColorPickerProps {
  value: string;
  onChange: (newValue: string) => void;
  placeholder?: string;
  className?: string;
  /** Title shown in the color panel. Defaults to the field's <label>. */
  label?: string;
  /** Controls whether to use the docked rail panel ("auto") or force a floating popover ("popover"). */
  mode?: "auto" | "popover";
  /** Side placement when rendered as a desktop popover. */
  popoverSide?: "bottom" | "right" | "top" | "left";
}

/** Finds the visible label for a field, e.g. <div><Label>Fill Color</Label><ColorInput/></div>. */
function findFieldLabel(el: HTMLElement | null): string | null {
  let node = el?.parentElement ?? null;
  for (let depth = 0; node && depth < 3; depth++, node = node.parentElement) {
    const label = node.querySelector(":scope > label");
    const text = label?.textContent?.trim();
    if (text) return text;
  }
  return null;
}

/**
 * Color field: a swatch + hex input. Inside the image editor rail the swatch
 * opens the shared docked color panel; elsewhere it falls back to a popover
 * (desktop) or bottom sheet (mobile).
 */
export function ColorInput({
  value,
  onChange,
  placeholder = "#000000",
  className,
  label,
  mode = "auto",
  popoverSide = "bottom",
}: ColorPickerProps) {
  const id = useId();
  const panel = useColorPanel();
  const isMobile = useIsMobile();
  const rootRef = useRef<HTMLDivElement>(null);

  const resolvedHex = useResolvedHex(value, placeholder);
  const dynamicMatch = isDynamicColor(value)
    ? value.trim().match(DYNAMIC_COLOR_RE)
    : null;

  // Local text input state (only while actively typing invalid/partial hex strings)
  const [typedText, setTypedText] = useState<string | null>(null);
  const displayText = typedText ?? (value || "");

  const [fallbackOpen, setFallbackOpen] = useState(false);
  const scrollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
    };
  }, []);

  // Stable onChange reference for panel activation
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const stableOnChange = useRef((v: string) => onChangeRef.current(v)).current;

  const docked = mode !== "popover" && !!panel && !isMobile;
  const isActive = docked && panel.open && panel.target?.id === id;

  const openPicker = () => {
    if (!docked) {
      setFallbackOpen(true);
      return;
    }
    const wasClosed = !panel.open;
    panel.activate({
      id,
      label: label || findFieldLabel(rootRef.current) || "Color",
      value,
      placeholder,
      onChange: stableOnChange,
    });
    const scrollIntoView = () => {
      rootRef.current?.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    };
    // Scroll field into view inside the rail immediately and after the dock transition
    requestAnimationFrame(() => requestAnimationFrame(scrollIntoView));
    if (wasClosed) {
      if (scrollTimerRef.current !== null) {
        window.clearTimeout(scrollTimerRef.current);
      }
      scrollTimerRef.current = window.setTimeout(() => {
        scrollTimerRef.current = null;
        scrollIntoView();
      }, 320);
    }
  };

  const swatch = (
    <button
      type="button"
      onClick={docked ? openPicker : undefined}
      aria-label="Choose color"
      aria-expanded={docked ? isActive : fallbackOpen}
      className={cn(
        "relative h-9 w-9 shrink-0 rounded-md border border-input shadow-sm transition-[border-color,box-shadow] hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer",
        isActive &&
          "ring-2 ring-foreground ring-offset-2 ring-offset-background"
      )}
      style={{ backgroundColor: resolvedHex }}
    >
      {dynamicMatch && (
        <span className="absolute -bottom-1 -right-1 flex size-4 items-center justify-center rounded-full border bg-background">
          <Link2Icon className="size-2.5 text-foreground" />
        </span>
      )}
    </button>
  );

  const field = dynamicMatch ? (
    <div
      className={cn(
        "flex h-9 min-w-0 flex-1 items-center gap-1.5 rounded-md border border-input bg-muted/40 pl-2.5 pr-1 text-xs",
        isActive && "border-foreground/40"
      )}
    >
      <button
        type="button"
        onClick={openPicker}
        className="flex min-w-0 flex-1 items-center gap-1.5 text-left cursor-pointer"
        title={value}
      >
        <Link2Icon className="size-3.5 shrink-0 text-muted-foreground" />
        <span className="truncate">
          {dynamicMatch[1]} ·{" "}
          {DYNAMIC_KIND_LABELS[dynamicMatch[2]] || dynamicMatch[2]}
        </span>
      </button>
      <button
        type="button"
        onClick={() => onChange(resolvedHex)}
        title="Unlink and keep the current color"
        aria-label="Unlink from image"
        className="flex size-6 shrink-0 items-center justify-center rounded text-muted-foreground hover:bg-accent hover:text-foreground cursor-pointer"
      >
        <XIcon className="size-3.5" />
      </button>
    </div>
  ) : (
    <Input
      value={displayText}
      onChange={(e) => {
        const val = e.target.value;
        setTypedText(val);
        onChange(val);
        if (isActive && panel) {
          panel.update(id, val);
        }
      }}
      onBlur={() => {
        setTypedText(null);
        if (!displayText.includes("{")) {
          rememberRecentColor(toHexColor(displayText));
        }
      }}
      placeholder={placeholder}
      spellCheck={false}
      className={cn(
        "h-9 min-w-0 flex-1 font-mono text-xs placeholder:normal-case",
        !displayText.includes("{") && "uppercase",
        isActive && "border-foreground/40"
      )}
    />
  );

  // Docked: the shared panel lives in the rail (see ColorPanelDock).
  if (docked) {
    return (
      <div ref={rootRef} className={cn("flex min-w-0 gap-2", className)}>
        {swatch}
        {field}
      </div>
    );
  }

  // Mobile fallback: bottom sheet.
  if (isMobile) {
    return (
      <>
        <div ref={rootRef} className={cn("flex min-w-0 gap-2", className)}>
          <span onClick={() => setFallbackOpen(true)} className="contents">
            {swatch}
          </span>
          {field}
        </div>
        <Drawer
          open={fallbackOpen}
          onOpenChange={setFallbackOpen}
          shouldScaleBackground={false}
        >
          <DrawerContent className="max-h-[85dvh] h-[85dvh] flex flex-col after:content-[''] after:absolute after:top-full after:left-0 after:right-0 after:h-96 after:bg-background">
            <div className="flex items-center justify-between px-4 py-3 border-b border-border/60 flex-none">
              <div className="flex items-center gap-1.5 min-w-0">
                <DrawerTitle className="text-base font-semibold text-foreground shrink-0">
                  Color Picker
                </DrawerTitle>
                {label && (
                  <span className="text-xs text-muted-foreground truncate">
                    · {label}
                  </span>
                )}
              </div>
              <DrawerDescription className="sr-only">
                Pick a color, a swatch, or link to an image.
              </DrawerDescription>
              <DrawerClose asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 rounded-full text-muted-foreground hover:text-foreground shrink-0"
                >
                  <XIcon className="size-4" />
                  <span className="sr-only">Close</span>
                </Button>
              </DrawerClose>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden flex flex-col pb-[env(safe-area-inset-bottom)]">
              <ColorPanelBody
                value={value}
                placeholder={placeholder}
                onChange={onChange}
              />
            </div>
          </DrawerContent>
        </Drawer>
      </>
    );
  }

  // Desktop fallback (used outside the editor rail): popover.
  return (
    <Popover open={fallbackOpen} onOpenChange={setFallbackOpen}>
      <div ref={rootRef} className={cn("flex min-w-0 gap-2", className)}>
        <PopoverTrigger asChild>{swatch}</PopoverTrigger>
        {field}
      </div>
      <PopoverContent
        side={popoverSide}
        align="start"
        sideOffset={6}
        collisionPadding={12}
        onOpenAutoFocus={(e) => e.preventDefault()}
        className="z-[70] flex w-[min(18rem,calc(100vw-1.5rem))] flex-col overflow-hidden p-0 pt-3 max-h-[min(34rem,var(--radix-popover-content-available-height))]"
      >
        <ColorPanelBody
          value={value}
          placeholder={placeholder}
          onChange={onChange}
        />
      </PopoverContent>
    </Popover>
  );
}

export default ColorInput;
