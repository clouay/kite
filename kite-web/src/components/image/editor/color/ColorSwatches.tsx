import React from "react";
import { CheckIcon, XIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { isLightColor, toHexColor } from "@/lib/image/photoColors";

export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-2">
      <div className="flex h-5 items-center justify-between">
        <h4 className="text-xs font-medium text-muted-foreground">{title}</h4>
        {action}
      </div>
      {children}
    </section>
  );
}

export function SwatchGrid({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(1.75rem,1fr))] gap-1.5 [@media(pointer:coarse)]:grid-cols-[repeat(auto-fill,minmax(2.25rem,1fr))] [@media(pointer:coarse)]:gap-2">
      {children}
    </div>
  );
}

export function Swatch({
  color,
  selected,
  label,
  onSelect,
  onRemove,
}: {
  color: string;
  selected: boolean;
  label?: string;
  onSelect: () => void;
  onRemove?: () => void;
}) {
  const hex = toHexColor(color);
  const light = isLightColor(hex);
  const name = label ? `${label} ${hex.toUpperCase()}` : hex.toUpperCase();
  return (
    <div className="relative aspect-square">
      <button
        type="button"
        onClick={onSelect}
        title={name}
        aria-label={name}
        aria-pressed={selected}
        className={cn(
          "flex size-full items-center justify-center rounded-md shadow-[inset_0_0_0_1px_rgba(0,0,0,0.12)] transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-background cursor-pointer",
          light && "shadow-[inset_0_0_0_1px_hsl(var(--border))]",
          selected &&
            "ring-2 ring-foreground ring-offset-1 ring-offset-background"
        )}
        style={{ backgroundColor: hex }}
      >
        {selected && (
          <CheckIcon
            className={cn("size-3.5", light ? "text-black" : "text-white")}
            strokeWidth={3}
          />
        )}
      </button>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${hex.toUpperCase()} from saved`}
          className="absolute -right-1 -top-1 flex size-4 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-sm hover:text-foreground cursor-pointer"
        >
          <XIcon className="size-2.5" />
        </button>
      )}
    </div>
  );
}
