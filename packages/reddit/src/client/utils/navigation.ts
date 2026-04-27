import { navigateTo } from "@devvit/web/client";

/**
 * Navigate to a URL, handling both Reddit and local dev environments.
 * In Reddit context, uses Devvit's navigateTo effect.
 * In local dev, falls back to window.open since there's no Reddit app wrapper.
 */
export function safeNavigateTo(url: string) {
  if (import.meta.env.DEV) {
    window.open(url, "_blank");
  } else {
    navigateTo(url);
  }
}


