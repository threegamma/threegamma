import { isEmojiFallback } from "@fifth-door/loom-renderer";
import React from "react";
import { getApiUrl } from "@/lib/env";

export { extractEmoji, isEmojiFallback } from "@fifth-door/loom-renderer";

/**
 * Check if a URL points to a sound file.
 * Sound files are preloaded separately by useSoundPlayer.
 */
export function isSoundUrl(url: string): boolean {
  const urlPath = url.split("?")[0].toLowerCase();
  return /\.(mp3|m4a|wav|ogg|aac|webm)$/.test(urlPath);
}

/**
 * Extract sound assets from an asset record.
 * Returns a Map of slug -> URL for sound files only.
 */
export function useSoundAssets(assets: Record<string, string> | undefined): Map<string, string> {
  return React.useMemo(() => {
    const sounds = new Map<string, string>();
    if (!assets) {
      console.log("[useSoundAssets] No assets provided");
      return sounds;
    }

    for (const [slug, url] of Object.entries(assets)) {
      if (isSoundUrl(url)) {
        sounds.set(slug, url);
      }
    }
    // DEBUG: Log extracted sounds
    console.log("[useSoundAssets] Extracted sounds:", {
      totalAssets: Object.keys(assets).length,
      soundCount: sounds.size,
      sounds: Array.from(sounds.keys()),
    });
    return sounds;
  }, [assets]);
}

/** Timeout for individual image fetches (ms) */
const IMAGE_FETCH_TIMEOUT_MS = 15_000;

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Fetch images and convert to base64 data URLs.
 * Returns a map of slug -> data URL for all successfully fetched images.
 * Failed fetches are omitted (caller falls back to original URL).
 */
async function fetchImagesAsDataUrls(
  assets: Record<string, string>,
  gameVersionId?: number | null,
  forceRevalidate?: boolean,
): Promise<Record<string, string>> {
  const imageEntries = Object.entries(assets).filter(
    ([_, url]) => !isEmojiFallback(url) && !isSoundUrl(url),
  );

  const skippedCount = Object.keys(assets).length - imageEntries.length;
  console.debug(
    `[LoomAssets] Fetching ${imageEntries.length} images as data URLs (${skippedCount} emojis/sounds skipped)...`,
  );

  if (imageEntries.length === 0) return {};

  let loaded = 0;
  let failed = 0;
  const results: Record<string, string> = {};

  await Promise.all(
    imageEntries.map(async ([slug, url]) => {
      const sourceUrl = gameVersionId
        ? `${getApiUrl()}/api/assets/proxy/${gameVersionId}/${encodeURIComponent(slug)}`
        : url;
      try {
        const response = await fetch(sourceUrl, {
          credentials: "include",
          signal: AbortSignal.timeout(IMAGE_FETCH_TIMEOUT_MS),
          ...(forceRevalidate && { cache: "no-cache" as RequestCache }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const blob = await response.blob();
        results[slug] = await blobToDataUrl(blob);
        loaded++;
        if (loaded % 10 === 0) {
          console.debug(`[LoomAssets] Fetched ${loaded}/${imageEntries.length} images...`);
        }
      } catch {
        failed++;
        console.debug(`[LoomAssets] Failed to fetch "${slug}"`);
      }
    }),
  );

  console.debug(
    `[LoomAssets] Fetch complete: ${loaded} loaded as data URLs, ${failed} failed (will use original URLs)`,
  );

  return results;
}

/**
 * Hook to preload Loom game assets for rendering.
 *
 * Fetches image assets and converts them to base64 data URLs so the iframe
 * receives self-contained image data that doesn't depend on browser cache
 * or signed URL expiry. Non-image assets (emoji, sounds) pass through unchanged.
 *
 * @param assets - Record of assetId -> value from match start response
 * @param gameVersionId - Optional game version id used for API asset proxy fetches
 * @param forceRevalidate - When true, bypasses browser cache (sends If-None-Match for ETag validation)
 * @returns assetMap (as Map) and isLoading state
 */
export function useLoomAssets(
  assets: Record<string, string> | undefined,
  gameVersionId?: number | null,
  forceRevalidate?: boolean,
) {
  const [resolvedAssets, setResolvedAssets] = React.useState<Record<string, string>>({});
  const [resolvedAssetsSource, setResolvedAssetsSource] = React.useState<
    Record<string, string> | undefined
  >(undefined);
  const [resolvedGameVersionId, setResolvedGameVersionId] = React.useState<
    number | null | undefined
  >(undefined);

  React.useEffect(() => {
    if (!assets || Object.keys(assets).length === 0) {
      setResolvedAssets(assets ?? {});
      setResolvedAssetsSource(assets);
      setResolvedGameVersionId(gameVersionId);
      return;
    }

    setResolvedAssets({});
    setResolvedAssetsSource(undefined);

    console.debug("[LoomAssets] Starting fetch for", Object.keys(assets).length, "assets");
    fetchImagesAsDataUrls(assets, gameVersionId, forceRevalidate).then((dataUrls) => {
      setResolvedAssets({ ...assets, ...dataUrls });
      setResolvedAssetsSource(assets);
      setResolvedGameVersionId(gameVersionId);
    });
  }, [assets, gameVersionId, forceRevalidate]);

  const assetMap = React.useMemo(() => {
    const map = new Map<string, string>();
    for (const [slug, value] of Object.entries(resolvedAssets)) {
      map.set(slug, value);
    }
    console.debug("[LoomAssets] Asset map created with", map.size, "entries");
    return map;
  }, [resolvedAssets]);

  const isLoading =
    assets !== undefined &&
    (resolvedAssetsSource !== assets || resolvedGameVersionId !== gameVersionId);

  return { assetMap, isLoading };
}
