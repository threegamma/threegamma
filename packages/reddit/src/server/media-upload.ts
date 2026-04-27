/**
 * Media upload utilities for Reddit's CDN with caching.
 * Uses fire-and-forget pattern: returns fallback URL immediately,
 * uploads to Reddit in background for future cache hits.
 */


// ============================================================================
// Types
// ============================================================================

export type MediaType = "image" | "gif" | "video";

export interface RedisAPI {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  expire: (key: string, seconds: number) => Promise<void>;
}

export interface MediaAPI {
  upload: (options: { url: string; type: MediaType }) => Promise<{ mediaUrl: string }>;
}

export interface MediaDependencies {
  media: MediaAPI;
  redis: RedisAPI;
}

/** Leaderboard entry from external API */
export interface LeaderboardEntry {
  userId: string;
  avatarUrl: string | null;
  avatarFilename?: string | null;
  avatarDataUrl?: string | null;
  [key: string]: unknown;
}

/** Game asset from external API */
export interface ExternalAsset {
  id: number;
  slug: string;
  s3Url: string | null;
  dataUrl: string | null;
  mimeType: string;
  updatedAt: string;
}

/** Minimal asset info needed for cache lookup */
interface AssetCacheInfo {
  slug: string;
  id: number;
  updatedAt: string | Date;
}

// ============================================================================
// Constants
// ============================================================================

export const AVATAR_CACHE_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const ASSET_CACHE_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

// ============================================================================
// Utilities
// ============================================================================

export function isValidRedditUrl(url: string): boolean {
  return url.includes("redd.it") || url.includes("redditmedia.com") || url.includes("reddit.com");
}

export function getMediaTypeFromMimeType(mimeType: string): MediaType {
  if (mimeType === "image/gif") return "gif";
  if (mimeType.startsWith("video/")) return "video";
  return "image";
}

// ============================================================================
// Cache checking helpers
// ============================================================================

/**
 * Check which avatar filenames are NOT cached in Redis.
 * Used to tell the API which avatars need data URLs.
 */
export async function getUncachedAvatarFilenames(
  entries: LeaderboardEntry[],
  redis: Pick<RedisAPI, "get">,
): Promise<string[]> {
  const uncached: string[] = [];

  await Promise.all(
    entries.map(async (entry) => {
      // Only check S3 avatars (not snoovatars or null)
      if (!entry.avatarFilename) return;

      const cacheKey = `reddit:avatar:${entry.avatarFilename}`;
      try {
        const cached = await redis.get(cacheKey);
        if (!cached) {
          uncached.push(entry.avatarFilename);
        }
      } catch {
        // Cache error - assume uncached
        uncached.push(entry.avatarFilename);
      }
    }),
  );

  return uncached;
}

/**
 * Check which asset slugs are NOT cached in Redis.
 * Used to tell the API which assets need data URLs.
 */
export async function getUncachedAssetSlugs(
  assets: AssetCacheInfo[],
  redis: RedisAPI,
): Promise<string[]> {
  const uncached: string[] = [];

  await Promise.all(
    assets.map(async (asset) => {
      const timestamp = new Date(asset.updatedAt).getTime();
      const cacheKey = `reddit:asset:cdn:${asset.id}:${timestamp}`;
      try {
        const cached = await redis.get(cacheKey);
        if (!cached) {
          uncached.push(asset.slug);
        }
      } catch {
        // Cache error - assume uncached
        uncached.push(asset.slug);
      }
    }),
  );

  return uncached;
}

// ============================================================================
// High-level processors
// ============================================================================

/**
 * Process leaderboard entries: resolve avatar URLs via cache or background upload.
 * 
 * Called AFTER cache check - entries should have avatarDataUrl only for uncached avatars.
 * Input: avatarUrl is signed S3 URL, avatarFilename for cache key, avatarDataUrl for uncached.
 * Output: avatarUrl is Reddit CDN URL (cached), data URL (fallback), or external URL (as-is).
 */
export async function processLeaderboardAvatars(
  entries: LeaderboardEntry[],
  deps: MediaDependencies,
): Promise<LeaderboardEntry[]> {
  return Promise.all(
    entries.map(async (entry) => {
      // No avatar
      if (!entry.avatarUrl) {
        return entry;
      }

      // External URL (snoovatar) or already Reddit CDN - return as-is
      if (!entry.avatarFilename || isValidRedditUrl(entry.avatarUrl)) {
        return entry;
      }

      const signedS3Url = entry.avatarUrl;
      const cacheKey = `reddit:avatar:${entry.avatarFilename}`;

      // Check cache (should hit if we called getUncachedAvatarFilenames first)
      try {
        const cachedUrl = await deps.redis.get(cacheKey);
        if (cachedUrl) {
          return { ...entry, avatarUrl: cachedUrl };
        }
      } catch {
        // Cache error - fall through to data URL
      }

      // Cache miss - use data URL from API
      if (!entry.avatarDataUrl) {
        return { ...entry, avatarUrl: null };
      }

      // Fire-and-forget upload to Reddit CDN
      void (async () => {
        try {
          const result = await deps.media.upload({ url: signedS3Url, type: "image" });
          if (result.mediaUrl && isValidRedditUrl(result.mediaUrl)) {
            await deps.redis.set(cacheKey, result.mediaUrl);
            await deps.redis.expire(cacheKey, AVATAR_CACHE_TTL_SECONDS);
          }
        } catch {
          // Upload failed - data URL fallback already returned
        }
      })();

      return { ...entry, avatarUrl: entry.avatarDataUrl };
    }),
  );
}

/**
 * Upload cover image to Reddit CDN and return the URL.
 * Unlike other assets, this WAITS for the upload to complete (no fire-and-forget)
 * because the data URL is too large to return in the init response (gRPC 4MB limit).
 *
 * Input: dataUrl is a base64 data URL from our API.
 * Output: Reddit CDN URL if successful, null otherwise (never returns data URL).
 */
export async function uploadCoverImage(
  dataUrl: string,
  gameVersionId: number,
  deps: MediaDependencies,
): Promise<string | null> {
  const cacheKey = `reddit:cover:${gameVersionId}`;

  // Check cache first
  try {
    const cached = await deps.redis.get(cacheKey);
    if (cached) {
      return cached;
    }
  } catch {
    // Cache error - continue to upload
  }

  // Upload data URL and wait (not fire-and-forget) - data URL is too large for gRPC limit
  try {
    const result = await deps.media.upload({ url: dataUrl, type: "image" });
    if (result.mediaUrl && isValidRedditUrl(result.mediaUrl)) {
      await deps.redis.set(cacheKey, result.mediaUrl);
      await deps.redis.expire(cacheKey, ASSET_CACHE_TTL_SECONDS);
      return result.mediaUrl;
    }
  } catch (error) {
    console.error(`Failed to upload cover image for gameVersionId ${gameVersionId}:`, error);
  }

  return null;
}

/**
 * Process game assets: resolve URLs via cache or background upload.
 * 
 * Input: s3Url is a signed S3 URL (or null if missing).
 * Output: map of slug -> URL (Reddit CDN if cached, data URL otherwise).
 */
export async function processGameAssets(
  assets: ExternalAsset[],
  deps: MediaDependencies,
): Promise<Record<string, string | null>> {
  const results = await Promise.all(
    assets.map(async (asset) => {
      if (!asset.s3Url) {
        return { slug: asset.slug, url: null };
      }

      const timestamp = new Date(asset.updatedAt).getTime();
      const cacheKey = `reddit:asset:cdn:${asset.id}:${timestamp}`;

      // Check cache for Reddit CDN URL
      try {
        const cachedUrl = await deps.redis.get(cacheKey);
        if (cachedUrl) {
          return { slug: asset.slug, url: cachedUrl };
        }
      } catch {
        // Cache error - fall through to data URL
      }

      // Cache miss - use data URL from API (Devvit can't fetch from S3)
      if (!asset.dataUrl) {
        return { slug: asset.slug, url: null };
      }

      // Fire-and-forget upload to Reddit CDN using S3 URL
      const s3UrlForUpload = asset.s3Url;
      if (s3UrlForUpload) {
        void (async () => {
          try {
            const mediaType = getMediaTypeFromMimeType(asset.mimeType);
            const result = await deps.media.upload({ url: s3UrlForUpload, type: mediaType });
            if (result.mediaUrl && isValidRedditUrl(result.mediaUrl)) {
              await deps.redis.set(cacheKey, result.mediaUrl);
              await deps.redis.expire(cacheKey, ASSET_CACHE_TTL_SECONDS);
            }
          } catch {
            // Upload failed - data URL fallback already returned
          }
        })();
      }

      return { slug: asset.slug, url: asset.dataUrl };
    }),
  );

  const assetMap: Record<string, string | null> = {};
  for (const { slug, url } of results) {
    assetMap[slug] = url;
  }
  return assetMap;
}

