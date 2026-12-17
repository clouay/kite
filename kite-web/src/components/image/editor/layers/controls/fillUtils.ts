import { Layer } from "@/lib/types/image.gen";

export function getClipPathForPolygon(shapeType?: string): string | undefined {
  switch (shapeType) {
    case "circle":
      return "circle(50% at 50% 50%)";
    case "hexagon":
      return "polygon(50% 0%, 95% 25%, 95% 75%, 50% 100%, 5% 75%, 5% 25%)";
    case "diamond":
      return "polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)";
    case "star":
      return "polygon(50% 3%, 63% 36%, 98% 36%, 70% 57%, 81% 91%, 50% 70%, 19% 91%, 30% 57%, 2% 36%, 37% 36%)";
    default:
      return undefined;
  }
}

export function buildFillBackgroundStyle(
  layer: Layer,
  resolveColor: (c?: string, d?: string) => string
): { hasGrad: boolean; background: string } {
  const hasGrad =
    layer.fill_type === "solid"
      ? false
      : Boolean(
          layer.gradient &&
            layer.gradient.stops &&
            layer.gradient.stops.length > 0 &&
            (layer.fill_type === "gradient" ||
              layer.fill_type === "linear-gradient" ||
              !layer.fill_type)
        );

  const bgValue = hasGrad
    ? `linear-gradient(${layer.gradient!.angle ?? 90}deg, ${layer
        .gradient!.stops.map((s, idx) => {
          const num =
            typeof s.offset === "number"
              ? s.offset
              : parseFloat(s.offset as unknown as string) || 0;
          const offsetPct =
            num > 0 && num <= 1 ? `${Math.round(num * 100)}%` : `${num}%`;
          const fallbackColor = idx === 0 ? "#000000" : "#f26522";
          return `${resolveColor(s.color, fallbackColor)} ${offsetPct}`;
        })
        .join(", ")})`
    : resolveColor(
        layer.color,
        layer.type === "background" ? "#1e1f22" : "#2b2d31"
      );

  const isGlass = Boolean(layer.backdrop_blur && layer.backdrop_blur > 0);
  let finalBg = bgValue;
  if (isGlass && finalBg && !hasGrad) {
    // Convert opaque hex to translucent glass so backdrop blur shows through.
    if (/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(finalBg.trim())) {
      const hex = finalBg.trim().replace("#", "");
      const r = parseInt(
        hex.length === 3 ? hex[0] + hex[0] : hex.slice(0, 2),
        16
      );
      const g = parseInt(
        hex.length === 3 ? hex[1] + hex[1] : hex.slice(2, 4),
        16
      );
      const b = parseInt(
        hex.length === 3 ? hex[2] + hex[2] : hex.slice(4, 6),
        16
      );
      finalBg = `rgba(${r}, ${g}, ${b}, 0.25)`;
    }
  }

  return { hasGrad, background: finalBg };
}
