/**
 * Shared asset utilities for both mobile and desktop renderers.
 *
 * Asset values can be either image URLs or emoji fallbacks.
 * Emoji fallbacks are prefixed with "emoji:" (e.g., "emoji:🎲").
 */

const EMOJI_PREFIX = "emoji:";

/** Check if a resolved asset value is an emoji fallback. */
export function isEmojiFallback(value: string): boolean {
  return value.startsWith(EMOJI_PREFIX);
}

/** Extract the emoji from an emoji fallback value. */
export function extractEmoji(value: string): string | null {
  if (!isEmojiFallback(value)) return null;
  return value.slice(EMOJI_PREFIX.length);
}
