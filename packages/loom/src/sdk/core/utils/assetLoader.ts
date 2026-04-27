/**
 * Helper utilities for loading assets in local development.
 * Uses Vite's import.meta.glob for auto-importing assets.
 */

/**
 * Create asset map from Vite glob imports.
 *
 * @example
 * ```typescript
 * const images = import.meta.glob("./assets/images/*.webp", { eager: true, as: "url" });
 * const sounds = import.meta.glob("./assets/sounds/*.mp3", { eager: true, as: "url" });
 *
 * const assetMap = createAssetMapFromGlobs({ images, sounds });
 * ```
 */
export function createAssetMapFromGlobs(globs: {
  images?: Record<string, string>;
  sounds?: Record<string, string>;
}): Map<string, string> {
  const map = new Map<string, string>();

  if (globs.images) {
    for (const [path, url] of Object.entries(globs.images)) {
      const slug = extractSlugFromPath(path);
      if (slug) map.set(slug, url);
    }
  }

  if (globs.sounds) {
    for (const [path, url] of Object.entries(globs.sounds)) {
      const slug = extractSlugFromPath(path);
      if (slug) map.set(slug, url);
    }
  }

  return map;
}

/**
 * Extract asset slug from file path.
 * @example
 * "./assets/images/knight-card.webp" -> "knight-card"
 * "./assets/sounds/sword-clash.mp3" -> "sword-clash"
 */
function extractSlugFromPath(path: string): string | null {
  const match = path.match(/\/([^/]+)\.\w+$/);
  return match ? match[1] : null;
}

/**
 * Merge multiple asset maps into one.
 * Later maps override earlier ones for duplicate keys.
 */
export function mergeAssetMaps(...maps: Map<string, string>[]): Map<string, string> {
  const merged = new Map<string, string>();

  for (const map of maps) {
    for (const [key, value] of map.entries()) {
      merged.set(key, value);
    }
  }

  return merged;
}
