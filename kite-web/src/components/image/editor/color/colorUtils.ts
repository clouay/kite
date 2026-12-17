import { useEffect, useMemo, useState } from "react";
import { Layer } from "@/lib/types/image.gen";
import { resolveValue } from "@/lib/image/interpolate";
import {
  DEFAULT_PLACEHOLDER_PHOTO,
  resolvePreviewSampleData,
  useImageEditorStore,
} from "@/lib/image/state";
import { toHexColor } from "@/lib/image/photoColors";

export const DEFAULT_COLORS = [
  "#000000",
  "#1e1f22",
  "#4e5058",
  "#80848e",
  "#b5bac1",
  "#ffffff",
  "#ed4245",
  "#f26522",
  "#fee75c",
  "#57f287",
  "#00b0f4",
  "#5865f2",
  "#9b59b6",
  "#eb459e",
];

export const DEFAULT_SAVED_COLORS = [
  "#5865f2",
  "#57f287",
  "#fee75c",
  "#eb459e",
  "#ed4245",
];

export const RECENT_KEY = "kite_img_recent_colors";
export const SAVED_KEY = "kite_img_saved_colors";
export const PANEL_HEIGHT_KEY = "kite_img_color_panel_height";
const MAX_RECENT = 12;

export type PhotoKind = "dominant" | "average" | "inverse";

export interface PhotoSource {
  key: string;
  layerId: string;
  layerName: string;
  varName: string;
  url: string;
  slotIndex: number;
  colors: Record<PhotoKind, string>;
}

export const PHOTO_KINDS: { kind: PhotoKind; label: string; hint: string }[] = [
  {
    kind: "dominant",
    label: "Dominant",
    hint: "Most prominent color in this image",
  },
  {
    kind: "average",
    label: "Average",
    hint: "Average pixel color of this image",
  },
  {
    kind: "inverse",
    label: "Inverse",
    hint: "Inverted complement of this image",
  },
];

/** Matches {{some_var.dominant}} / .average / .inverse (+ legacy aliases). */
export const DYNAMIC_COLOR_RE =
  /^\{\{\s*([a-zA-Z0-9_.-]+?)\.(dominant|average|color|inverse|inverted|average_inverse|dominant_inverse)\s*\}\}$/;

export const DYNAMIC_KIND_LABELS: Record<string, string> = {
  dominant: "Dominant",
  average: "Average",
  color: "Average",
  inverse: "Inverse",
  inverted: "Inverse",
  average_inverse: "Inverse",
  dominant_inverse: "Dominant inverse",
};

export function isHexColor(v: string) {
  return /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v.trim());
}

export function isDynamicColor(v: unknown): v is string {
  return (
    typeof v === "string" &&
    v.trim().startsWith("{{") &&
    v.trim().endsWith("}}")
  );
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/** Resolves a static or dynamic color value to a displayable hex. */
export function useResolvedHex(value: string, placeholder = "#000000") {
  const template = useImageEditorStore((s) => s.template);
  const sampleData = template.sample_data;
  const layers = template.data?.layers;
  const context = useMemo(
    () => ({
      ...resolvePreviewSampleData(layers || [], sampleData),
      _layers: layers || [],
    }),
    [sampleData, layers]
  );
  const dynamic = isDynamicColor(value);

  const [, setTick] = useState(0);
  useEffect(() => {
    if (!dynamic) return;
    const onReady = () => setTick((t) => t + 1);
    window.addEventListener("photo-colors-ready", onReady);
    return () => window.removeEventListener("photo-colors-ready", onReady);
  }, [dynamic]);

  if (dynamic) {
    const res = resolveValue(value, context);
    if (
      typeof res === "string" &&
      (res.startsWith("#") || res.startsWith("rgb"))
    ) {
      return toHexColor(res);
    }
  }
  return toHexColor(value || placeholder);
}

export function hexToRgb(hex: string): [number, number, number] {
  const h = toHexColor(hex).slice(1);
  return [
    parseInt(h.slice(0, 2), 16) || 0,
    parseInt(h.slice(2, 4), 16) || 0,
    parseInt(h.slice(4, 6), 16) || 0,
  ];
}

export function readList(key: string, fallback: string[]): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((c) => typeof c === "string")
      : fallback;
  } catch {
    return fallback;
  }
}

export function writeList(key: string, list: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list));
  } catch {
    // storage unavailable
  }
}

export function pushRecentColor(hex: string): string[] {
  const lower = toHexColor(hex);
  const next = [
    lower,
    ...readList(RECENT_KEY, []).filter((c) => c !== lower),
  ].slice(0, MAX_RECENT);
  writeList(RECENT_KEY, next);
  window.dispatchEvent(new CustomEvent("kite-recent-colors"));
  return next;
}

export function rememberRecentColor(hex: string) {
  if (isHexColor(hex)) pushRecentColor(hex);
}

export function extractDocumentColors(layers: Layer[] = []): string[] {
  const set = new Set<string>();
  const add = (c?: string) => {
    if (c && typeof c === "string" && !c.includes("{{")) {
      set.add(toHexColor(c));
    }
  };
  for (const l of layers) {
    const a = l as any;
    [
      l.color,
      l.fill_color,
      l.background_color,
      l.border_color,
      l.shadow_color,
      l.overlay_color,
      l.stroke_color,
      a.badge_bg,
      a.badge_color,
    ].forEach(add);
    l.gradient?.stops?.forEach((s) => add(s.color));
    l.strokes?.forEach((s) => add(s.color));
  }
  return Array.from(set);
}

export function buildPhotoSourceMetadata(
  layers: Layer[],
  sampleData: Record<string, any>
) {
  const imgLayers = layers.filter((l) => l.type === "image");
  const usedSlugs = new Map<string, number>();
  const usedVarNames = new Set<string>();

  return imgLayers.map((l, i) => {
    let url = l.image_url || "";
    const m = url.match(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/);

    const baseSlug = l.name ? slugify(l.name) : `image_${i + 1}`;
    const count = (usedSlugs.get(baseSlug) || 0) + 1;
    usedSlugs.set(baseSlug, count);
    const disambiguatedSlug = count === 1 ? baseSlug : `${baseSlug}_${count}`;

    let varName: string;
    if (m && !usedVarNames.has(m[1].toLowerCase())) {
      varName = m[1];
    } else {
      varName = disambiguatedSlug;
    }
    usedVarNames.add(varName.toLowerCase());

    if (url.includes("{{")) {
      const r = resolveValue(url, {
        ...sampleData,
        _layers: layers,
      });
      url = r ? String(r) : "";
    }
    if (!/^(https?:|data:|\/)/.test(url)) url = DEFAULT_PLACEHOLDER_PHOTO;
    return {
      key: `${l.id || `img_${i}`}`,
      layerId: l.id || "",
      layerName: l.name || `Image ${i + 1}`,
      varName,
      url,
      slotIndex: i,
    };
  });
}
