import { OnboardingTrack } from "./types";

const PROGRESS_KEY = "kite_image_onboarding_progress_v1";
const TRACK_KEY = "kite_image_onboarding_track_v1";

export function getCompletedOnboardingIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

export function markOnboardingSectionComplete(id: string): string[] {
  const existing = getCompletedOnboardingIds();
  if (existing.includes(id)) return existing;
  const next = [...existing, id];
  if (typeof window !== "undefined") {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function resetOnboardingProgress(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(PROGRESS_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function getSavedOnboardingTrack(): OnboardingTrack | null {
  if (typeof window === "undefined") return null;
  try {
    const val = localStorage.getItem(TRACK_KEY);
    return val === "basic" || val === "advanced" ? val : null;
  } catch {
    return null;
  }
}

export function saveOnboardingTrack(track: OnboardingTrack): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TRACK_KEY, track);
  } catch {
    // Ignore storage errors
  }
}
