import env from "@/lib/env/client";

/**
 * Single feature flag governing all Image Templates / Image Editor beta notices.
 * Set to `false` (or delete the `components/image/beta` folder) when graduating
 * Image Templates out of beta.
 */
export const IMAGE_EDITOR_BETA = true;

const BETA_DISMISSED_KEY = "kite_image_beta_dismissed_v1";
const BETA_SNOOZED_KEY = "kite_image_beta_snoozed_v1";

export function getImageBetaGitHubIssuesUrl(): string {
  return `${env.NEXT_PUBLIC_GITHUB_LINK}/issues`;
}

export function getImageBetaDiscordUrl(): string {
  return env.NEXT_PUBLIC_DISCORD_LINK;
}

export function isImageBetaDismissed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(BETA_DISMISSED_KEY) === "1";
  } catch {
    return false;
  }
}

export function dismissImageBetaPermanently(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(BETA_DISMISSED_KEY, "1");
  } catch {
    // Ignore storage errors
  }
}

export function isImageBetaSnoozed(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(BETA_SNOOZED_KEY) === "1";
  } catch {
    return false;
  }
}

export function snoozeImageBetaForSession(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(BETA_SNOOZED_KEY, "1");
  } catch {
    // Ignore storage errors
  }
}

export function shouldShowImageBetaNotice(): boolean {
  if (!IMAGE_EDITOR_BETA) return false;
  return !isImageBetaDismissed() && !isImageBetaSnoozed();
}
