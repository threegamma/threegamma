/**
 * Asset Resolution for Loom Games
 *
 * Resolves asset IDs from game manifests to signed URLs or emoji fallbacks.
 */

import { getIcon, PREFAB_ASSET_SETS, type PrefabSetId, Prefabs } from "@fifth-door/loom";
import type { S3Service } from "@fifth-door/utils";
import type Redis from "ioredis";

interface ImagePrefabS3Config {
  type: "image";
  basePrefix: string;
  filePaths: Record<string, string>;
}

interface IconPrefabS3Config {
  type: "icon";
}

interface SoundPrefabS3Config {
  type: "sound";
  basePrefix: string;
  filePaths: Record<string, string>;
}

type PrefabS3Config = ImagePrefabS3Config | IconPrefabS3Config | SoundPrefabS3Config;
type PrefabS3ConfigMap = { [K in PrefabSetId]: PrefabS3Config };

/**
 * S3 storage locations for prefab asset sets.
 */
const PREFAB_S3_CONFIG: PrefabS3ConfigMap = {
  // ==========================================================================
  // IMAGE SETS
  // ==========================================================================

  [Prefabs.STANDARD_PLAYING_CARDS]: {
    type: "image",
    basePrefix: "generic_playing_cards",
    filePaths: {
      // Hearts
      "2-hearts": "2H.jpg",
      "3-hearts": "3H.jpg",
      "4-hearts": "4H.jpg",
      "5-hearts": "5H.jpg",
      "6-hearts": "6H.jpg",
      "7-hearts": "7H.jpg",
      "8-hearts": "8H.jpg",
      "9-hearts": "9H.jpg",
      "10-hearts": "10H.jpg",
      "j-hearts": "JH.jpg",
      "q-hearts": "QH.jpg",
      "k-hearts": "KH.jpg",
      "a-hearts": "AH.jpg",
      // Diamonds
      "2-diamonds": "2D.jpg",
      "3-diamonds": "3D.jpg",
      "4-diamonds": "4D.jpg",
      "5-diamonds": "5D.jpg",
      "6-diamonds": "6D.jpg",
      "7-diamonds": "7D.jpg",
      "8-diamonds": "8D.jpg",
      "9-diamonds": "9D.jpg",
      "10-diamonds": "10D.jpg",
      "j-diamonds": "JD.jpg",
      "q-diamonds": "QD.jpg",
      "k-diamonds": "KD.jpg",
      "a-diamonds": "AD.jpg",
      // Clubs
      "2-clubs": "2C.jpg",
      "3-clubs": "3C.jpg",
      "4-clubs": "4C.jpg",
      "5-clubs": "5C.jpg",
      "6-clubs": "6C.jpg",
      "7-clubs": "7C.jpg",
      "8-clubs": "8C.jpg",
      "9-clubs": "9C.jpg",
      "10-clubs": "10C.jpg",
      "j-clubs": "JC.jpg",
      "q-clubs": "QC.jpg",
      "k-clubs": "KC.jpg",
      "a-clubs": "AC.jpg",
      // Spades
      "2-spades": "2S.jpg",
      "3-spades": "3S.jpg",
      "4-spades": "4S.jpg",
      "5-spades": "5S.jpg",
      "6-spades": "6S.jpg",
      "7-spades": "7S.jpg",
      "8-spades": "8S.jpg",
      "9-spades": "9S.jpg",
      "10-spades": "10S.jpg",
      "j-spades": "JS.jpg",
      "q-spades": "QS.jpg",
      "k-spades": "KS.jpg",
      "a-spades": "AS.jpg",
      "card-back": "card-back.jpg",
    },
  },

  [Prefabs.COMMON_ICONS]: {
    type: "icon",
  },

  // ==========================================================================
  // SOUND SETS
  // ==========================================================================

  [Prefabs.SOUNDS_QUIZ]: {
    type: "sound",
    basePrefix: "sounds/quiz",
    filePaths: {
      chime: "chime.m4a",
      buzz: "buzz.m4a",
    },
  },

  [Prefabs.SOUNDS_CARD_ACTIONS]: {
    type: "sound",
    basePrefix: "sounds/card-actions",
    filePaths: {
      "card-flip": "card-flip.m4a",
      "card-deal": "card-deal.m4a",
      "card-deal-1-card": "card-deal-1-card.m4a",
      "card-shuffle": "card-shuffle.m4a",
      "card-place": "card-place.m4a",
    },
  },

  [Prefabs.SOUNDS_GAME_END]: {
    type: "sound",
    basePrefix: "sounds/game-over",
    filePaths: {
      "win-fanfare": "win-fanfare.m4a",
      "lose-sound": "lose-sound.m4a",
    },
  },

  [Prefabs.SOUNDS_POINTS]: {
    type: "sound",
    basePrefix: "sounds/points",
    filePaths: {
      "coin-collect": "coin-collect.m4a",
      "level-up": "level-up.m4a",
    },
  },

  [Prefabs.SOUNDS_DICE]: {
    type: "sound",
    basePrefix: "sounds/dice",
    filePaths: {
      "dice-roll": "dice-roll.m4a",
    },
  },

  [Prefabs.SOUNDS_BOARD]: {
    type: "sound",
    basePrefix: "sounds/board",
    filePaths: {
      "piece-move": "piece-move.m4a",
      "tile-place": "tile-place.m4a",
    },
  },
};

// =============================================================================
// CACHE UTILITIES
// =============================================================================

/**
 * Generate the Redis cache key for a signed URL.
 * Used for both caching and cache invalidation.
 */
export function getSignedUrlCacheKey(s3Key: string): string {
  return `signed-url:${s3Key}`;
}

/**
 * Invalidate the signed URL cache for an asset.
 * Call this when an asset is uploaded or replaced.
 */
export async function invalidateAssetCache(redis: Redis, s3Key: string): Promise<void> {
  const cacheKey = getSignedUrlCacheKey(s3Key);
  await redis.del(cacheKey);
}

/**
 * Get all image slugs declared in prefab asset sets (regardless of whether they have S3 files).
 * Used by the asset management UI to show all customizable slots.
 */
export function getPrefabImageSlugs(assetSets: string[]): string[] {
  const slugs: string[] = [];
  for (const setId of assetSets) {
    const prefabSet = PREFAB_ASSET_SETS[setId as PrefabSetId];
    if (!prefabSet?.images) continue;
    slugs.push(...Object.keys(prefabSet.images));
  }
  return slugs;
}

export function getPrefabSoundSlugs(assetSets: string[]): Set<string> {
  const slugs = new Set<string>();
  for (const setId of assetSets) {
    const prefabSet = PREFAB_ASSET_SETS[setId as PrefabSetId];
    if (!prefabSet?.sounds) continue;
    for (const slug of Object.keys(prefabSet.sounds)) {
      slugs.add(slug);
    }
  }
  return slugs;
}

interface LoomAssetResolverDeps {
  s3Service: S3Service;
  redis: Redis;
}

/** Custom asset (from game_assets table) */
interface CustomAsset {
  slug: string;
  url: string;
}

/**
 * Resolve all assets for a Loom game based on its manifest.
 *
 * Returns a map of assetId -> value where value is:
 * - Signed S3 URL for image assets
 * - "emoji:X" for icon assets with emoji fallback
 *
 * Custom assets take precedence over prefab assets.
 */
export async function resolveLoomAssets(
  deps: LoomAssetResolverDeps,
  assetSets: string[],
  customAssets?: CustomAsset[],
): Promise<Record<string, string>> {
  const { s3Service, redis } = deps;
  const assets: Record<string, string> = {};

  // Build a set of slugs that have custom overrides
  const overrideSlugs = new Set(customAssets?.map((o) => o.slug) ?? []);

  for (const setId of assetSets) {
    const prefabSet = PREFAB_ASSET_SETS[setId as PrefabSetId];
    const s3Config = PREFAB_S3_CONFIG[setId as PrefabSetId];
    if (!prefabSet || !s3Config) continue;

    if (s3Config.type === "image") {
      // Resolve image assets from S3
      const imageConfig = s3Config;
      await Promise.all(
        Object.keys(prefabSet.images ?? {}).map(async (slug) => {
          // Skip if this slug has a custom override
          if (overrideSlugs.has(slug)) return;

          // Get file path from S3 config
          const filePath = imageConfig.filePaths[slug];
          if (!filePath) return;

          const key = `${imageConfig.basePrefix}/${filePath}`;
          const cacheKey = getSignedUrlCacheKey(key);

          // Check Redis cache first
          let signedUrl = await redis.get(cacheKey);

          if (!signedUrl) {
            const url = await s3Service.generateSignedDownloadUrl(key, 3600);
            if (!url) return;
            signedUrl = url;
            // Cache for 50 minutes (shorter than 60min expiry for safety)
            await redis.set(cacheKey, signedUrl, "EX", 3000);
          }

          assets[slug] = signedUrl;
        }),
      );
    } else if (s3Config.type === "icon") {
      // Resolve icon assets with emoji fallbacks from SDK
      for (const [slug, declaration] of Object.entries(prefabSet.icons ?? {})) {
        // Skip if this slug has a custom override
        if (overrideSlugs.has(slug)) continue;

        // Use Iconify identifier from SDK
        if (declaration.iconKey) {
          assets[slug] = `iconify:${getIcon(declaration.iconKey)}`;
        }
      }
    } else if (s3Config.type === "sound") {
      // Resolve sound assets from S3
      const soundConfig = s3Config;
      await Promise.all(
        Object.keys(prefabSet.sounds ?? {}).map(async (slug) => {
          // Skip if this slug has a custom override
          if (overrideSlugs.has(slug)) return;

          // Get file path from S3 config
          const filePath = soundConfig.filePaths[slug];
          if (!filePath) return;

          const key = `${soundConfig.basePrefix}/${filePath}`;
          const cacheKey = getSignedUrlCacheKey(key);

          // Check Redis cache first
          let signedUrl = await redis.get(cacheKey);

          if (!signedUrl) {
            const url = await s3Service.generateSignedDownloadUrl(key, 3600);
            if (!url) return;
            signedUrl = url;
            // Cache for 50 minutes (shorter than 60min expiry for safety)
            await redis.set(cacheKey, signedUrl, "EX", 3000);
          }

          assets[slug] = signedUrl;
        }),
      );
    }
  }

  // Apply custom assets
  if (customAssets) {
    console.log(
      `[AssetResolver] Processing ${customAssets.length} custom assets:`,
      customAssets.map((a) => a.slug),
    );
    await Promise.all(
      customAssets.map(async (asset) => {
        // Generate signed URL for custom asset
        let key: string;
        try {
          const parsedUrl = new URL(asset.url);
          key = parsedUrl.pathname.replace(/^\/+/, "");
        } catch {
          key = asset.url.replace(/^\/+/, "");
        }
        console.log(`[AssetResolver] Asset "${asset.slug}": url="${asset.url}" -> key="${key}"`);
        const cacheKey = getSignedUrlCacheKey(key);

        let signedUrl = await redis.get(cacheKey);

        if (!signedUrl) {
          const url = await s3Service.generateSignedDownloadUrl(key, 3600);
          if (url) {
            signedUrl = url;
            await redis.set(cacheKey, signedUrl, "EX", 3000);
          } else {
            console.error(`[AssetResolver] ❌ S3 signing FAILED for "${asset.slug}" key="${key}"`);
          }
        }

        if (signedUrl) {
          console.log(`[AssetResolver] ✅ Resolved "${asset.slug}"`);
          assets[asset.slug] = signedUrl;
        } else {
          console.error(`[AssetResolver] ❌ No signed URL for "${asset.slug}"`);
        }
      }),
    );
  }

  return assets;
}
