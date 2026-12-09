export type CanvasInteractionMode = "select" | "pan";

export const IMAGE_INTERACTION_MODE_STORAGE_KEY =
  "kite-image-interaction-mode";

export function loadCanvasInteractionMode(): CanvasInteractionMode {
  if (typeof window === "undefined") return "select";
  try {
    const raw = window.localStorage.getItem(IMAGE_INTERACTION_MODE_STORAGE_KEY);
    return raw === "pan" ? "pan" : "select";
  } catch {
    return "select";
  }
}

export function saveCanvasInteractionMode(mode: CanvasInteractionMode): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(IMAGE_INTERACTION_MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore storage errors (private browsing / quota).
  }
}
