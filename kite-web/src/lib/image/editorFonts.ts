interface EditorFontEntry {
  cssVar: string;
  fallback: string;
}

const fontEntriesByName: Record<string, EditorFontEntry> = {
  inter: { cssVar: "--font-editor-inter", fallback: "'Inter', sans-serif" },
  roboto: { cssVar: "--font-editor-roboto", fallback: "'Roboto', sans-serif" },
  poppins: {
    cssVar: "--font-editor-poppins",
    fallback: "'Poppins', sans-serif",
  },
  montserrat: {
    cssVar: "--font-editor-montserrat",
    fallback: "'Montserrat', sans-serif",
  },
  oswald: { cssVar: "--font-editor-oswald", fallback: "'Oswald', sans-serif" },
  "bebas neue": {
    cssVar: "--font-editor-bebas-neue",
    fallback: "'Bebas Neue', sans-serif",
  },
  "fira code": {
    cssVar: "--font-editor-fira-code",
    fallback: "'Fira Code', monospace",
  },
  "jetbrains mono": {
    cssVar: "--font-editor-jetbrains-mono",
    fallback: "'JetBrains Mono', monospace",
  },
  merriweather: {
    cssVar: "--font-editor-merriweather",
    fallback: "'Merriweather', serif",
  },
  "playfair display": {
    cssVar: "--font-editor-playfair-display",
    fallback: "'Playfair Display', serif",
  },
  "comic neue": {
    cssVar: "--font-editor-comic-neue",
    fallback: "'Comic Neue', sans-serif",
  },
  orbitron: {
    cssVar: "--font-editor-orbitron",
    fallback: "'Orbitron', sans-serif",
  },
  "press start 2p": {
    cssVar: "--font-editor-press-start-2p",
    fallback: "'Press Start 2P', monospace",
  },
};

export const EDITOR_FONT_OPTIONS = [
  { label: "Inter (default)", value: "Inter" },
  { label: "Roboto", value: "Roboto" },
  { label: "Poppins", value: "Poppins" },
  { label: "Montserrat", value: "Montserrat" },
  { label: "Oswald", value: "Oswald" },
  { label: "Bebas Neue", value: "Bebas Neue" },
  { label: "Fira Code (monospace)", value: "Fira Code" },
  { label: "JetBrains Mono", value: "JetBrains Mono" },
  { label: "Merriweather (serif)", value: "Merriweather" },
  { label: "Playfair Display", value: "Playfair Display" },
  { label: "Comic Neue", value: "Comic Neue" },
  { label: "Orbitron (sci-fi)", value: "Orbitron" },
  { label: "Press Start 2P (retro 8-bit)", value: "Press Start 2P" },
];

export function normalizeEditorFontKey(family?: string): string {
  if (!family) return "Inter";
  const primary = family
    .split(",")[0]
    .replace(/['"]/g, "")
    .trim()
    .toLowerCase();
  if (!primary || primary === "inherit" || primary === "sans-serif") {
    return "Inter";
  }
  if (primary === "serif") return "Merriweather";
  if (primary === "monospace") return "JetBrains Mono";

  for (const opt of EDITOR_FONT_OPTIONS) {
    if (opt.value.toLowerCase() === primary) return opt.value;
  }
  if (primary.includes("bebas")) return "Bebas Neue";
  if (primary.includes("press start")) return "Press Start 2P";
  if (primary.includes("orbitron")) return "Orbitron";
  if (primary.includes("comic")) return "Comic Neue";
  if (primary.includes("playfair")) return "Playfair Display";
  if (primary.includes("merriweather")) return "Merriweather";
  if (primary.includes("fira")) return "Fira Code";
  if (primary.includes("jetbrains")) return "JetBrains Mono";
  if (primary.includes("oswald")) return "Oswald";
  if (primary.includes("montserrat")) return "Montserrat";
  if (primary.includes("poppins")) return "Poppins";
  if (primary.includes("roboto")) return "Roboto";
  return "Inter";
}

export function resolveEditorFontFamily(family?: string): string {
  const canonical = normalizeEditorFontKey(family).toLowerCase();
  const entry = fontEntriesByName[canonical] || fontEntriesByName.inter;
  return `var(${entry.cssVar}), ${entry.fallback}`;
}

export function resolveCanvasFontFamily(family?: string): string {
  const canonical = normalizeEditorFontKey(family).toLowerCase();
  const entry = fontEntriesByName[canonical] || fontEntriesByName.inter;
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    const computed = window
      .getComputedStyle(document.documentElement)
      .getPropertyValue(entry.cssVar)
      .trim();
    if (computed && !computed.includes("var(")) {
      return `${computed}, ${entry.fallback}`;
    }
  }
  return entry.fallback;
}
