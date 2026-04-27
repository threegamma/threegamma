import type { Router } from "express";
import { realtime, reddit as redditApi } from "@devvit/web/server";
import { AnalyticsEvents } from "@fifth-door/utils";
import type {
  ExecuteActionRequest,
  ExecuteActionResponse,
  InitResponse,
} from "../shared/types/api";
import { createPost } from "./core/post";
import {
  processLeaderboardAvatars,
  processGameAssets,
  getUncachedAvatarFilenames,
  getUncachedAssetSlugs,
  uploadCoverImage,
  type LeaderboardEntry,
  type ExternalAsset,
} from "./media-upload";

// ============================================================================
// Cache Configuration
// ============================================================================

const CACHE_TTL_SECONDS = 1 * 60; // 1 minute

interface CachedInitData {
  gameSlug: string | null;
  gameVersionId: number | null;
  gameTitle: string | null;
  subtitle: string | null;
  coverImageUrl: string | null;
  gameRules: unknown | null;
  showVictoryScreen: boolean;
  startScreenConfig: {
    titleAnimation?: string;
    buttonAnimation?: string;
  } | null;
  backgroundColor: string | null;
  foregroundColor: string | null;
}

interface CachedSubredditMapping {
  gameSlug: string;
  postName: string | null;
  playStyle: "standard" | "daily";
}

function getInitCacheKey(postId: string): string {
  return `cache:init:${postId}`;
}

function getLeaderboardCacheKey(postId: string): string {
  return `cache:leaderboard:${postId}`;
}

function getSubredditMappingCacheKey(subredditName: string): string {
  return `cache:subreddit-mapping:${subredditName}`;
}

function getAssetsCacheKey(gameVersionId: string): string {
  return `cache:assets:${gameVersionId}`;
}

function getIconCacheKey(iconIdentifier: string): string {
  return `cache:icon:${iconIdentifier}`;
}

/**
 * Determines the external API base URL based on the subreddit name.
 * Development subreddits (those ending in _dev or containing _dev_) use the dev API.
 * Production subreddits use the production API.
 *
 * You can override this behavior by:
 * 1. Setting EXTERNAL_API_BASE_URL environment variable (highest priority)
 * 2. Configuring subreddit-specific mappings below
 * 3. Using NODE_ENV as a fallback
 */
function getExternalApiBaseUrl(subredditName: string | undefined): string {
  if (process.env.EXTERNAL_API_BASE_URL) {
    return process.env.EXTERNAL_API_BASE_URL;
  }

  if (subredditName) {
    if (subredditName.endsWith("_dev") || subredditName.includes("_dev_")) {
      return "https://locapi.fifthdoor.com";
    }
    return "https://api.beta.fifthdoor.com";
  }

  return "https://locapi.fifthdoor.com";
}

type Context = {
  postId: string | undefined;
  subredditName: string | undefined;
  postData?: unknown;
};

type RedisAPI = {
  get: (key: string) => Promise<string | null>;
  set: (key: string, value: string) => Promise<void>;
  expire: (key: string, seconds: number) => Promise<void>;
  incrBy: (key: string, increment: number) => Promise<number>;
};

type RedditUser = {
  id: string;
  username: string;
};

type RedditAPI = {
  getCurrentUser: () => Promise<RedditUser | null>;
  getSnoovatarUrl: (username: string) => Promise<string | undefined>;
};

type SettingsAPI = {
  get: (key: string) => Promise<string | number | true | string[] | undefined>;
};

type MediaAPI = {
  upload: (options: { url: string; type: "image" | "gif" | "video" }) => Promise<{ mediaUrl: string }>;
};

type Dependencies = {
  context: Context;
  redis: RedisAPI;
  reddit: RedditAPI;
  settings?: SettingsAPI;
  media?: MediaAPI;
  createPostFn?: (metadata?: { date?: string; gameSlug?: string; contentKey?: string; postName?: string | null }) => Promise<{ id: string }>;
  getPostById?: (postId: string) => Promise<{ setPostData: (data: unknown) => Promise<void>; getPostData: () => Promise<unknown> }>;
};

interface ApiConfig {
  apiBaseUrl: string;
  apiKey: string;
}

type ApiConfigResult =
  | { ok: true; config: ApiConfig }
  | { ok: false; error: string; status: number };


async function fetchSubredditMapping(
  subredditName: string,
  settings: SettingsAPI | undefined,
  redis?: RedisAPI,
): Promise<{ gameSlug: string; postName: string | null; playStyle: "standard" | "daily" } | null> {
  // Check cache first
  if (redis) {
    try {
      const cacheKey = getSubredditMappingCacheKey(subredditName);
      const cached = await redis.get(cacheKey);
      if (cached) {
        const mapping = JSON.parse(cached) as CachedSubredditMapping;
        console.log(`[SubredditMapping] ✅ Cache hit for ${subredditName}`, JSON.stringify(mapping));
        return mapping;
      }
    } catch (cacheError) {
      console.error("Error reading subreddit mapping cache:", cacheError);
    }
  }

  try {
    const apiConfigResult = await getApiConfig(subredditName, settings);
    if (apiConfigResult.ok) {
      const { apiBaseUrl, apiKey } = apiConfigResult.config;
      const mappingUrl = `${apiBaseUrl}/api/external/subreddit-mappings/${encodeURIComponent(subredditName)}`;
      console.log(`[SubredditMapping] 🔗 API call: GET ${mappingUrl}`);
      const mappingResponse = await fetch(mappingUrl, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": apiKey,
          },
        },
      );

      if (mappingResponse.ok) {
        const mapping = (await mappingResponse.json()) as {
          gameSlug: string;
          postName: string | null;
          playStyle: "standard" | "daily";
        } | null;
        console.log(`[SubredditMapping] 📥 API response for ${subredditName}:`, JSON.stringify(mapping));
        if (mapping?.gameSlug) {
          const result: CachedSubredditMapping = {
            gameSlug: mapping.gameSlug,
            postName: mapping.postName ?? null,
            playStyle: mapping.playStyle ?? "standard",
          };

          // Cache the result
          if (redis) {
            try {
              const cacheKey = getSubredditMappingCacheKey(subredditName);
              await redis.set(cacheKey, JSON.stringify(result));
              await redis.expire(cacheKey, CACHE_TTL_SECONDS);
              console.log(`[SubredditMapping] 💾 Cached mapping for ${subredditName}`);
            } catch (cacheError) {
              console.error("Error caching subreddit mapping:", cacheError);
            }
          }

          return result;
        }
      }
    }
  } catch (error) {
    console.error("Error fetching subreddit mapping:", error);
  }
  return null;
}

interface GameSlugResult {
  gameSlug: string | null;
  postName: string | null;
  playStyle: "standard" | "daily" | null;
  source: "postData" | "subredditMapping" | null;
}

interface GetGameSlugOptions {
  postData: { gameSlug?: string } | null | undefined;
  subredditName: string | undefined;
  settings: SettingsAPI | undefined;
  redis?: RedisAPI | undefined;
  includeLogging?: boolean;
}

async function getGameSlugWithPriority(options: GetGameSlugOptions): Promise<GameSlugResult> {
  const { postData, subredditName, settings, redis, includeLogging = false } = options;

  // Priority 1: Check postData for game slug
  if (postData?.gameSlug && typeof postData.gameSlug === "string") {
    if (includeLogging) {
      console.log(`[GameSlug] ✅ Game slug found in postData: ${postData.gameSlug}`);
    }
    return {
      gameSlug: postData.gameSlug,
      postName: null,
      playStyle: null,
      source: "postData",
    };
  }

  // Priority 2: Look up subreddit mapping (with caching)
  if (subredditName) {
    if (includeLogging) {
      console.log(`[GameSlug] 🔍 Looking up subreddit mapping for: ${subredditName}`);
    }
    const mapping = await fetchSubredditMapping(subredditName, settings, redis);
    if (mapping) {
      if (includeLogging) {
        console.log(`[GameSlug] ✅ Game slug found via subreddit mapping: ${mapping.gameSlug}`);
      }
      return {
        gameSlug: mapping.gameSlug,
        postName: mapping.postName,
        playStyle: mapping.playStyle,
        source: "subredditMapping",
      };
    }
  }

  if (includeLogging) {
    console.warn(`[GameSlug] ⚠️  No game slug found from any source ${JSON.stringify(options)}`);
  }

  return { gameSlug: null, postName: null, playStyle: null, source: null };
}

async function getGameSlugAndPostName(
  subredditName: string | undefined,
  settings: SettingsAPI | undefined,
  redis?: RedisAPI,
): Promise<{ gameSlug: string | null; postName: string | null; playStyle: "standard" | "daily" | null }> {
  const result = await getGameSlugWithPriority({
    postData: null,
    subredditName,
    settings,
    redis,
    includeLogging: false,
  });
  return {
    gameSlug: result.gameSlug,
    postName: result.postName,
    playStyle: result.playStyle,
  };
}

/**
 * Fetch metadata from subreddit mapping. Always hits the API (never cached)
 * so that operators can change metadata and have it take effect on the next post.
 */
async function fetchSubredditMetadata(
  subredditName: string | undefined,
  settings: SettingsAPI | undefined,
): Promise<Record<string, string> | null> {
  if (!subredditName || !settings) return null;

  try {
    const apiBaseUrl = getExternalApiBaseUrl(subredditName);
    const apiKey = await settings.get("fifthDoorApiKey");
    if (!apiKey || typeof apiKey !== "string") return null;

    const metadataUrl = `${apiBaseUrl}/api/external/subreddit-mappings/${encodeURIComponent(subredditName)}`;
    console.log(`[SubredditMetadata] 🔗 API call: GET ${metadataUrl}`);
    const response = await fetch(metadataUrl, {
        method: "GET",
        headers: { "Content-Type": "application/json", "X-API-Key": apiKey },
      },
    );

    if (!response.ok) {
      console.log(`[SubredditMetadata] ❌ API returned ${response.status} for ${subredditName}`);
      return null;
    }

    const data = (await response.json()) as { metadata?: Record<string, unknown> | null };
    console.log(`[SubredditMetadata] 📥 API response for ${subredditName}:`, JSON.stringify(data));
    if (!data.metadata || typeof data.metadata !== "object") return null;

    const result: Record<string, string> = {};
    for (const [k, v] of Object.entries(data.metadata)) {
      if (typeof v === "string") result[k] = v;
    }
    return Object.keys(result).length > 0 ? result : null;
  } catch (error) {
    console.error("Error fetching subreddit metadata:", error);
    return null;
  }
}

async function getApiConfig(
  subredditName: string | undefined,
  settings: SettingsAPI | undefined,
): Promise<ApiConfigResult> {
  const apiBaseUrl = getExternalApiBaseUrl(subredditName);

  if (!settings) {
    console.error("Settings API not available (likely running in local dev)");
    return { ok: false, error: "Settings API not available", status: 500 };
  }

  const apiKey = await settings.get("fifthDoorApiKey");
  if (apiKey && typeof apiKey === "string") {
    return { ok: true, config: { apiBaseUrl, apiKey } };
  }

  console.error("No API key configured. Set fifthDoorApiKey in app settings.");
  return { ok: false, error: "API key not configured", status: 500 };
}

interface ExternalAnalyticsOptions {
  apiBaseUrl: string;
  apiKey: string;
  userId: string;
  event: string;
  properties: Record<string, unknown> | undefined;
  subredditName: string | undefined;
  postId: string | undefined;
}

async function sendExternalAnalyticsEvent({
  apiBaseUrl,
  apiKey,
  userId,
  event,
  properties,
  subredditName,
  postId,
}: ExternalAnalyticsOptions): Promise<void> {
  try {
    const response = await fetch(`${apiBaseUrl}/api/external/analytics`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": apiKey,
      },
      body: JSON.stringify({
        userId,
        event,
        properties: properties || {},
        subredditName,
        postId,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Failed to send analytics event ${event}: ${response.status} ${errorText}`);
    }
  } catch (error) {
    console.error(`Error sending analytics event ${event}:`, error);
  }
}

export function setupRoutes(router: Router, deps: Dependencies): void {
  const { context, redis, reddit, settings, media, createPostFn = createPost, getPostById } = deps;

  router.get<{ postId: string }, InitResponse | { status: string; message: string; requiresRefresh?: boolean }>(
    "/api/init",
    async (_req, res): Promise<void> => {
      const { postId } = context;

      if (!postId) {
        console.error("API Init Error: postId not found in devvit context");
        res.status(400).json({
          status: "error",
          message: "postId is required but missing from context",
        });
        return;
      }

      try {
        const [redditUser] = await Promise.all([reddit.getCurrentUser()]);

        let userId: string | null = null;
        let gameVersionId: number | null = null;
        let gameSlug: string | null = null;
        let gameTitle: string | null = null;
        let subtitle: string | null = null;
        let coverImageUrl: string | null = null;
        let gameRules: unknown | null = null;
        let startScreenConfig: { titleAnimation?: string; buttonAnimation?: string } | null = null;
        let showVictoryScreen = true;
        let backgroundColor: string | null = null;
        let foregroundColor: string | null = null;
        let userSettings: { showInLeaderboard?: boolean } = {};

        // Check cache for init data (gameSlug + gameVersionId + subtitle + colors)
        const initCacheKey = getInitCacheKey(postId);
        // TODO: remove after testing
        const skipCache = true;
        let cacheHit = false;
        try {
          const cachedInit = skipCache ? null : await redis.get(initCacheKey);
          if (cachedInit) {
            const cached = JSON.parse(cachedInit) as CachedInitData;
            gameSlug = cached.gameSlug;
            gameVersionId = cached.gameVersionId;
            gameTitle = cached.gameTitle;
            subtitle = cached.subtitle;
            coverImageUrl = cached.coverImageUrl;
            gameRules = cached.gameRules;
            showVictoryScreen = cached.showVictoryScreen ?? true;
            startScreenConfig = cached.startScreenConfig;
            backgroundColor = cached.backgroundColor;
            foregroundColor = cached.foregroundColor;
            cacheHit = true;
            console.log(`[Init] ✅ Cache hit for post ${postId}`, JSON.stringify(cached));
          }
        } catch (cacheError) {
          console.error("Error reading init cache:", cacheError);
        }

        // If cache miss, fetch game slug and version
        if (!cacheHit) {
          const postData = context.postData as { gameSlug?: string; date?: string } | undefined;
          const gameSlugResult = await getGameSlugWithPriority({
            postData,
            subredditName: context.subredditName,
            settings,
            redis,
            includeLogging: true,
          });
          gameSlug = gameSlugResult.gameSlug;
        }

        const apiConfigResult = await getApiConfig(context.subredditName, settings);
        if (apiConfigResult.ok) {
          const { apiBaseUrl, apiKey } = apiConfigResult.config;

          // Create/fetch user (always done - user-specific)
          if (redditUser?.id) {
            try {
              // Fetch snoovatar URL for the user
              let snoovatarUrl: string | undefined;
              try {
                snoovatarUrl = await reddit.getSnoovatarUrl(redditUser.username);
              } catch (snoovatarError) {
                console.error("Error fetching snoovatar URL:", snoovatarError);
              }

              const userBody = { externalId: redditUser.id, authProvider: "reddit", username: redditUser.username, snoovatarUrl: snoovatarUrl ? "(present)" : undefined };
              console.log(`[Init] 🔗 API call: POST ${apiBaseUrl}/api/external/users`, JSON.stringify(userBody));
              const userResponse = await fetch(`${apiBaseUrl}/api/external/users`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                  "X-API-Key": apiKey,
                },
                body: JSON.stringify({
                  externalId: redditUser.id,
                  authProvider: "reddit",
                  username: redditUser.username,
                  snoovatarUrl,
                }),
              });

              if (userResponse.ok) {
                const user = (await userResponse.json()) as {
                  id: string;
                  settings?: { showInLeaderboard?: boolean };
                } | null;
                userId = user?.id ?? null;
                userSettings = user?.settings ?? {};
                console.log(`[Init] 📥 users response: userId=${userId}`);
              } else {
                const errorText = await userResponse.text();
                console.error(
                  `[Init] ❌ users failed: ${userResponse.status} ${errorText}`,
                );
              }
            } catch (apiError) {
              console.error("Error creating user:", apiError);
            }
          }

          // Fetch game info if not cached
          if (gameSlug && !cacheHit) {
            try {
              const gameInfoUrl = `${apiBaseUrl}/api/external/games/info?gameSlug=${encodeURIComponent(gameSlug)}`;
              console.log(`[Init] 🔗 API call: GET ${gameInfoUrl}`);
              const gameInfoResponse = await fetch(gameInfoUrl, {
                  method: "GET",
                  headers: {
                    "Content-Type": "application/json",
                    "X-API-Key": apiKey,
                  },
                },
              );

              if (gameInfoResponse.ok) {
                const gameInfo = (await gameInfoResponse.json()) as {
                  gameVersionId: number;
                  title: string;
                  subtitle: string | null;
                  coverImageDataUrl: string | null;
                  gameRules: unknown | null;
                  showVictoryScreen?: boolean;
                  startScreenConfig: {
                    titleAnimation?: string;
                    buttonAnimation?: string;
                  } | null;
                  backgroundColor: string | null;
                  foregroundColor: string | null;
                };
                console.log(`[Init] 📥 games/info response: gameVersionId=${gameInfo.gameVersionId}, title=${gameInfo.title}, showVictoryScreen=${gameInfo.showVictoryScreen}`);
                gameVersionId = gameInfo.gameVersionId;
                gameTitle = gameInfo.title;
                subtitle = gameInfo.subtitle;
                gameRules = gameInfo.gameRules;
                showVictoryScreen = gameInfo.showVictoryScreen ?? true;
                startScreenConfig = gameInfo.startScreenConfig;
                backgroundColor = gameInfo.backgroundColor;
                foregroundColor = gameInfo.foregroundColor;

                // Upload cover image data URL to Reddit CDN (waits for completion - data URL is too large for gRPC)
                if (gameVersionId && gameInfo.coverImageDataUrl && media) {
                  coverImageUrl = await uploadCoverImage(
                    gameInfo.coverImageDataUrl,
                    gameVersionId,
                    { redis, media },
                  );
                }

                // Cache the init data
                try {
                  const cacheData: CachedInitData = {
                    gameSlug,
                    gameVersionId,
                    gameTitle,
                    subtitle,
                    coverImageUrl,
                    gameRules,
                    showVictoryScreen,
                    startScreenConfig,
                    backgroundColor,
                    foregroundColor,
                  };
                  await redis.set(initCacheKey, JSON.stringify(cacheData));
                  await redis.expire(initCacheKey, CACHE_TTL_SECONDS);
                  console.log(`[Init] 💾 Cached init data for post ${postId}`);
                } catch (cacheError) {
                  console.error("Error caching init data:", cacheError);
                }
              } else {
                console.error(`[Init] ❌ games/info failed: ${gameInfoResponse.status}`);
              }
            } catch (apiError) {
              console.error("Error fetching game info:", apiError);
            }
          }

          if (userId) {
            await sendExternalAnalyticsEvent({
              apiBaseUrl,
              apiKey,
              userId,
              event: AnalyticsEvents.GAME_VIEWED,
              properties: {
                ...(gameSlug ? { gameSlug } : {}),
              },
              subredditName: context.subredditName,
              postId: context.postId,
            });
          }
        }

        console.log("Sending init response:", {
          type: "init",
          postId: postId,
          username: redditUser?.username ?? "anonymous",
          userId,
          gameSlug,
          gameVersionId,
          gameTitle,
          subtitle,
          startScreenConfig,
          backgroundColor,
          foregroundColor,
        });

        res.json({
          type: "init",
          postId: postId,
          username: redditUser?.username ?? "anonymous",
          userId,
          gameSlug,
          gameVersionId,
          gameTitle,
          subtitle,
          coverImageUrl,
          gameRules: gameRules as
            | {
                overview: string;
                goal: string;
                gameplay: string[];
                end: string;
              }
            | null,
          startScreenConfig,
          showVictoryScreen,
          backgroundColor,
          foregroundColor,
          userSettings,
        });
      } catch (error) {
        console.error(`API Init Error for post ${postId}:`, error);
        
        // Check if it's a JWT/authentication error (common after long inactivity)
        const errorMessage = error instanceof Error ? error.message : String(error);
        const isJWTError = errorMessage.toLowerCase().includes("jwt") || errorMessage.toLowerCase().includes("authentication");
        
        if (isJWTError) {
          res.status(401).json({ 
            status: "error", 
            message: "Your session has expired. Please refresh the page to continue.",
            requiresRefresh: true
          });
          return;
        }
        
        // Other errors
        const displayMessage = error instanceof Error 
          ? `Initialization failed: ${error.message}`
          : "Unknown error during initialization";
        res.status(400).json({ status: "error", message: displayMessage });
      }
    },
  );

  router.get<
    unknown,
    | {
        gameState: unknown;
        actions: unknown[];
        layout?: unknown;
        matchId: number;
        playerId: number;
      }
    | { status: string; message: string }
  >("/api/match/active", async (req, res): Promise<void> => {
    const { userId, gameSlug } = req.query;

    if (!userId || typeof userId !== "string") {
      res.status(400).json({
        status: "error",
        message: "userId is required",
      });
      return;
    }

    if (!gameSlug || typeof gameSlug !== "string") {
      res.status(400).json({
        status: "error",
        message: "gameSlug is required",
      });
      return;
    }

    try {
      const apiConfigResult = await getApiConfig(context.subredditName, settings);
      if (!apiConfigResult.ok) {
        res.status(apiConfigResult.status).json({ status: "error", message: apiConfigResult.error });
        return;
      }
      const { apiBaseUrl, apiKey } = apiConfigResult.config;

      // Get date and contentKey from post metadata
      let targetDate: string | undefined;
      let contentKey: string | undefined;
      if (context.postData) {
        const postData = context.postData as { date?: string; contentKey?: string };
        targetDate = postData.date;
        contentKey = postData.contentKey;
      } else if (context.postId && getPostById) {
        try {
          const post = await getPostById(context.postId);
          const postData = (await post.getPostData()) as { date?: string; contentKey?: string } | null;
          targetDate = postData?.date;
          contentKey = postData?.contentKey;
        } catch (postError) {
          console.error("Error accessing post metadata:", postError);
        }
      }

      console.log(`[MatchActive] Post metadata resolved: targetDate=${targetDate ?? "none"}, contentKey=${contentKey ?? "none"}, postId=${context.postId}`);

      // Build query string with optional targetDate and contentKey
      const queryParams = new URLSearchParams({
        userId,
        gameSlug,
      });
      if (targetDate) {
        queryParams.append("targetDate", targetDate);
      }
      if (contentKey) {
        queryParams.append("contentKey", contentKey);
      }

      let matchResponse: Response | null = null;
      try {
        const activeUrl = `${apiBaseUrl}/api/external/matches/active?${queryParams.toString()}`;
        console.log(`[MatchActive] 🔗 API call: GET ${activeUrl}`);
        matchResponse = await fetch(activeUrl, {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              "X-API-Key": apiKey,
            },
          },
        );

        // If response is ok, return the match data
        if (matchResponse.ok) {
          const matchData = (await matchResponse.json()) as {
            gameState: unknown;
            actions: unknown[];
            layout?: unknown;
            matchId: number;
            playerId: number;
          };
          console.log(`[MatchActive] 📥 matches/active response: matchId=${matchData.matchId}, playerId=${matchData.playerId}`);
          res.json(matchData);
          return;
        }

        // If not ok but not 404, return the error
        if (matchResponse.status !== 404) {
          const errorText = await matchResponse.text();
          console.error(
            `Failed to get active match: status=${matchResponse.status}, error=${errorText}`,
          );
          res.status(matchResponse.status).json({
            status: "error",
            message: `Failed to get active match: ${errorText}`,
          });
          return;
        }
      } catch (fetchError) {
        // Devvit's fetch throws errors for 404s instead of returning a response
        // Check if it's a 404 error
        const errorMessage = fetchError instanceof Error ? fetchError.message : String(fetchError);
        const is404 = errorMessage.includes("404") || errorMessage.includes("Not Found");

        if (!is404) {
          console.error("Network error fetching active match:", fetchError);
          const errorMessage = fetchError instanceof Error ? fetchError.message : "Unknown error";
          res.status(500).json({
            status: "error",
            message: `Failed to get active match: ${errorMessage}`,
          });
          return;
        }

        // If it's a 404, fall through to create a new match
        console.log(
          `No active match found (404) for userId=${userId}, gameSlug=${gameSlug}, contentKey=${contentKey ?? "none"}, creating new match`,
        );
      }

      // If we get here, either matchResponse was 404 or fetch threw a 404 error
      // Create a new match
      try {
        const startBody = { userId, gameSlug, targetDate, contentKey };
        console.log(`[MatchActive] 🔗 API call: POST ${apiBaseUrl}/api/external/matches/start`, JSON.stringify(startBody));
        const startMatchResponse = await fetch(`${apiBaseUrl}/api/external/matches/start`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": apiKey,
          },
          body: JSON.stringify(startBody),
        });

        if (!startMatchResponse.ok) {
          const errorText = await startMatchResponse.text();
          console.error(
            `[MatchActive] ❌ matches/start failed: status=${startMatchResponse.status}, error=${errorText}`,
          );
          res.status(startMatchResponse.status).json({
            status: "error",
            message: `Failed to start match: ${errorText}`,
          });
          return;
        }

        const matchData = (await startMatchResponse.json()) as {
          gameState: unknown;
          actions: unknown[];
          layout?: unknown;
          matchId: number;
          playerId: number;
          nextPlayerIsBot?: boolean;
          nextPlayerId?: number | null;
        };

        console.log(`[MatchActive] 📥 matches/start response: matchId=${matchData.matchId}, playerId=${matchData.playerId}`);

        await sendExternalAnalyticsEvent({
          apiBaseUrl,
          apiKey,
          userId,
          event: AnalyticsEvents.GAME_STARTED,
          properties: {
            gameSlug,
            matchId: matchData.matchId,
          },
          subredditName: context.subredditName,
          postId: context.postId,
        });
        
        // If nextPlayerIsBot is true, the client will need to call /api/game/bot-play
        if (matchData.nextPlayerIsBot) {
          console.log(`🤖 Initial bot player ${matchData.nextPlayerId} needs to act - client should call bot-play`);
        }

        res.json(matchData);
        return;
      } catch (startError) {
        console.error("Error creating new match:", startError);
        const errorMessage = startError instanceof Error ? startError.message : "Unknown error";
        res.status(500).json({
          status: "error",
          message: `Failed to create new match: ${errorMessage}`,
        });
        return;
      }
    } catch (apiError) {
      console.error("Error calling external API match/active:", apiError);
      const errorMessage = apiError instanceof Error ? apiError.message : "Unknown error";
      res.status(500).json({
        status: "error",
        message: `Failed to get active match: ${errorMessage}`,
      });
    }
  });

  router.post<
    unknown,
    | {
        gameState: unknown;
        actions: unknown[];
        layout?: unknown;
        matchId: number;
        playerId: number;
      }
    | { status: string; message: string }
  >("/api/match/start", async (req, res): Promise<void> => {
    const { userId, gameSlug } = req.body;

    if (!userId || typeof userId !== "string") {
      res.status(400).json({
        status: "error",
        message: "userId is required",
      });
      return;
    }

    if (!gameSlug || typeof gameSlug !== "string") {
      res.status(400).json({
        status: "error",
        message: "gameSlug is required",
      });
      return;
    }

    try {
      const apiConfigResult = await getApiConfig(context.subredditName, settings);
      if (!apiConfigResult.ok) {
        res.status(apiConfigResult.status).json({ status: "error", message: apiConfigResult.error });
        return;
      }
      const { apiBaseUrl, apiKey } = apiConfigResult.config;

      // Get date and contentKey from post metadata
      let targetDate: string | undefined;
      let contentKey: string | undefined;
      if (context.postData) {
        const postData = context.postData as { date?: string; contentKey?: string };
        targetDate = postData.date;
        contentKey = postData.contentKey;
      } else if (context.postId && getPostById) {
        try {
          const post = await getPostById(context.postId);
          const postData = (await post.getPostData()) as { date?: string; contentKey?: string } | null;
          targetDate = postData?.date;
          contentKey = postData?.contentKey;
        } catch (postError) {
          console.error("Error accessing post metadata:", postError);
        }
      }

      console.log(`[MatchStart] Post metadata resolved: targetDate=${targetDate ?? "none"}, contentKey=${contentKey ?? "none"}, postId=${context.postId}`);

      const startBody = { userId, gameSlug, targetDate, contentKey };
      console.log(`[MatchStart] 🔗 API call: POST ${apiBaseUrl}/api/external/matches/start`, JSON.stringify(startBody));
      const matchResponse = await fetch(`${apiBaseUrl}/api/external/matches/start`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey,
        },
        body: JSON.stringify(startBody),
      });

      if (!matchResponse.ok) {
        const errorText = await matchResponse.text();
        console.error(`[MatchStart] ❌ matches/start failed: ${matchResponse.status} ${errorText}`);
        res.status(matchResponse.status).json({
          status: "error",
          message: `Failed to start match: ${errorText}`,
        });
        return;
      }

      const matchData = (await matchResponse.json()) as {
        gameState: unknown;
        actions: unknown[];
        layout?: unknown;
        matchId: number;
        playerId: number;
      };

      console.log(`[MatchStart] 📥 matches/start response: matchId=${matchData.matchId}, playerId=${matchData.playerId}`);

      await sendExternalAnalyticsEvent({
        apiBaseUrl,
        apiKey,
        userId,
        event: AnalyticsEvents.GAME_STARTED,
        properties: {
          gameSlug,
          matchId: matchData.matchId,
        },
        subredditName: context.subredditName,
        postId: context.postId,
      });

      res.json(matchData);
    } catch (apiError) {
      console.error("Error calling external API match/start:", apiError);
      const errorMessage = apiError instanceof Error ? apiError.message : "Unknown error";
      res.status(500).json({
        status: "error",
        message: `Failed to start match: ${errorMessage}`,
      });
    }
  });

  router.post("/internal/on-app-install", async (_req, res): Promise<void> => {
    // Acknowledge installation - user will need to configure the API key 
    // in app settings and create a post using mod tools to finalize integration
    console.log(`Fifth Door app installed on r/${context.subredditName}`);
    res.json({
      status: "success",
      message: `Fifth Door app installed on r/${context.subredditName}. Configure your API key in app settings, then use the menu action to create your first game post.`,
    });
  });

  router.post("/internal/menu/post-create", async (_req, res): Promise<void> => {
    try {
      const today = new Date().toISOString().split("T")[0] as string;

      // Get game slug, post name, and play style using priority logic (with caching)
      const { gameSlug, postName, playStyle } = await getGameSlugAndPostName(context.subredditName, settings, redis);

      // Always fetch fresh metadata (never cached)
      const metadata = await fetchSubredditMetadata(context.subredditName, settings);

      const post = await createPostFn({
        date: today,
        ...(gameSlug ? { gameSlug } : {}),
        postName: postName,
        playStyle: playStyle,
        ...(metadata ? { extra: metadata } : {}),
      });

      res.json({
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      });
    } catch (error) {
      console.error(`Error creating post: ${error}`);
      res.status(400).json({
        status: "error",
        message: "Failed to create post",
      });
    }
  });

  router.post("/internal/scheduler/daily-post", async (_req, res): Promise<void> => {
    try {
      // DST-aware check: only execute if it's actually midnight Eastern Time
      // Cron fires at both 4 AM and 5 AM UTC to cover EDT (UTC-4) and EST (UTC-5)
      const now = new Date();
      const etHour = parseInt(
        now.toLocaleString("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }),
        10,
      );

      if (etHour !== 0) {
        console.log(`Skipping daily-post: ET hour is ${etHour}, not midnight`);
        res.json({
          status: "skipped",
          message: `Not midnight ET (current ET hour: ${etHour})`,
        });
        return;
      }

      const today = now.toISOString().split("T")[0] as string;

      if (!settings) {
        console.error("Settings API not available (likely running in local dev)");
        res.status(500).json({
          status: "error",
          message: "Settings API not available",
        });
        return;
      }

      // Check if API key is configured - skip daily posts for unconfigured subreddits
      const apiKey = await settings.get("fifthDoorApiKey");
      if (!apiKey || typeof apiKey !== "string") {
        console.log(`Skipping daily-post for r/${context.subredditName}: API key not configured`);
        res.json({
          status: "skipped",
          message: "API key not configured",
        });
        return;
      }

      // Get game slug, post name, and play style using priority logic (with caching)
      const { gameSlug, postName, playStyle } = await getGameSlugAndPostName(context.subredditName, settings, redis);

      // Only create scheduled posts for daily games
      if (playStyle !== "daily") {
        console.log(`Skipping daily-post: game "${gameSlug}" is not a daily game (playStyle: ${playStyle})`);
        res.json({
          status: "skipped",
          message: `Game is not a daily game (playStyle: ${playStyle ?? "unknown"})`,
        });
        return;
      }

      // Always fetch fresh metadata (never cached)
      const metadata = await fetchSubredditMetadata(context.subredditName, settings);

      const post = await createPostFn({
        date: today,
        ...(gameSlug ? { gameSlug } : {}),
        postName: postName,
        playStyle: playStyle,
        ...(metadata ? { extra: metadata } : {}),
      });

      console.log(`Daily post created: ${post.id} for date ${today}`);

      // Store post reference in the database
      try {
        const apiBaseUrl = getExternalApiBaseUrl(context.subredditName);
        if (gameSlug && context.subredditName) {
          await fetch(`${apiBaseUrl}/api/external/external-posts`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-API-Key": apiKey,
            },
            body: JSON.stringify({
              postId: post.id,
              date: today,
              gameSlug,
              platform: "reddit",
              subredditName: context.subredditName,
            }),
          });
          console.log(`Post reference stored for ${post.id} on ${today}`);
        }
      } catch (storageError) {
        // Log but don't fail the post creation if storage fails
        console.error(`Failed to store post reference: ${storageError}`);
      }

      res.json({
        status: "success",
        message: `Daily post created with id ${post.id}`,
        postId: post.id,
        date: today,
      });
    } catch (error) {
      console.error(`Error creating daily post: ${error}`);
      res.status(400).json({
        status: "error",
        message: "Failed to create daily post",
      });
    }
  });

  router.post<unknown, { postUrl: string } | { status: string; message: string }>(
    "/api/content-post",
    async (req, res): Promise<void> => {
      try {
        const { contentKey, gameSlug } = req.body as {
          contentKey?: string;
          gameSlug?: string;
        };

        if (!contentKey || !gameSlug) {
          res.status(400).json({ status: "error", message: "contentKey and gameSlug are required" });
          return;
        }

        const { postName } = await getGameSlugAndPostName(context.subredditName, settings, redis);
        const postTitle = postName || "Fifth Door";

        const post = await createPostFn({
          gameSlug,
          contentKey,
          postName: postTitle,
        });

        const postUrl = context.subredditName
          ? `https://reddit.com/r/${context.subredditName}/comments/${post.id}`
          : `https://reddit.com/comments/${post.id}`;

        res.json({ postUrl });
      } catch (error) {
        console.error("Error creating content post:", error);
        res.status(500).json({ status: "error", message: "Failed to create post" });
      }
    },
  );

  router.post<unknown, { success: boolean } | { status: string; message: string }>(
    "/api/content-comment",
    async (req, res): Promise<void> => {
      try {
        const { text } = req.body as { text?: string };

        if (!text?.trim()) {
          res.status(400).json({ status: "error", message: "text is required" });
          return;
        }

        const { postId } = context;
        if (!postId) {
          res.status(400).json({ status: "error", message: "No post context available" });
          return;
        }

        const trimmedText = text.trim();
        const commentTargetId = (
          postId.startsWith("t3_") ? postId : `t3_${postId}`
        ) as `t3_${string}`;
        const userCommentRequest = {
          id: commentTargetId,
          text: trimmedText,
          runAs: "USER",
        } satisfies Parameters<typeof redditApi.submitComment>[0];
        await redditApi.submitComment(userCommentRequest);

        res.json({ success: true });
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        console.error("Error posting comment:", error);
        res.status(500).json({
          status: "error",
          message: `Failed to post comment: ${errorMessage}`,
        });
      }
    },
  );

  router.post<
    unknown,
    | (ExecuteActionResponse & {
        gameState?: unknown;
        actions?: unknown[];
        layout?: unknown;
        matchId?: number;
        playerId?: number;
      })
    | { status: string; message: string },
    ExecuteActionRequest
  >("/api/game/execute-action", async (req, res): Promise<void> => {
    const { actionName, params, matchId, playerId } = req.body;

    if (!actionName) {
      res.status(400).json({
        status: "error",
        message: "actionName is required",
      });
      return;
    }

    if (!matchId || typeof matchId !== "number") {
      res.status(400).json({
        status: "error",
        message: "matchId is required and must be a number",
      });
      return;
    }

    if (!playerId || typeof playerId !== "number") {
      res.status(400).json({
        status: "error",
        message: "playerId is required and must be a number",
      });
      return;
    }

    try {
      const apiConfigResult = await getApiConfig(context.subredditName, settings);
      if (!apiConfigResult.ok) {
        res.status(apiConfigResult.status).json({ status: "error", message: apiConfigResult.error });
        return;
      }
      const { apiBaseUrl, apiKey } = apiConfigResult.config;

      const actionResponse = await fetch(`${apiBaseUrl}/api/external/matches/execute-action`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey,
        },
        body: JSON.stringify({
          matchId,
          playerId,
          actionName,
          params: params || {},
        }),
      });

      if (!actionResponse.ok) {
        const errorText = await actionResponse.text();
        console.error(`Failed to execute action: ${actionResponse.status} ${errorText}`);
        res.status(actionResponse.status).json({
          status: "error",
          message: `Failed to execute action: ${errorText}`,
        });
        return;
      }

      let actionData = (await actionResponse.json()) as ExecuteActionResponse & {
        gameState?: unknown;
        actions?: unknown[];
        layout?: unknown;
        matchId?: number;
        playerId?: number;
        nextPlayerIsBot?: boolean;
        nextPlayerId?: number | null;
      };

      // Helper function to send realtime events for an action result
      async function sendRealtimeEvents(
        data: { gameState?: unknown; matchId?: number },
        actionPlayerId: number,
        actionNameForEvent: string,
      ) {
        if (!data.matchId) return;
        
        try {
          const gameState = data.gameState as
            | { events?: Array<{ type: string; data: Record<string, unknown> }> }
            | undefined;
          const events = gameState?.events || [];

          // Send player_action_executed event
          const playerActionEvent = {
            type: "player_action_executed",
            data: {
              playerSlot: actionPlayerId,
              actionName: actionNameForEvent,
              success: true,
            },
            matchId: data.matchId,
            timestamp: new Date().toISOString(),
          };
          await realtime.send(`match-${data.matchId}`, JSON.parse(JSON.stringify(playerActionEvent)));

          // Send all game events from the response
          for (const event of events) {
            const matchEvent = {
              type: event.type,
              data: event.data || {},
              matchId: data.matchId,
              timestamp: new Date().toISOString(),
            };
            await realtime.send(`match-${data.matchId}`, JSON.parse(JSON.stringify(matchEvent)));
          }
        } catch (realtimeError) {
          console.error("Failed to send realtime events:", realtimeError);
        }
      }

      // Send realtime events for the human player's action
      if (actionData.success && matchId) {
        await sendRealtimeEvents(actionData, playerId, actionName);
      }

      // If nextPlayerIsBot is true, the client will need to call /api/game/bot-play
      if (actionData.nextPlayerIsBot) {
        console.log(`🤖 Bot player ${actionData.nextPlayerId} is next - client should call bot-play`);
      }

      res.json(actionData);
    } catch (apiError) {
      console.error("Error calling external API game/execute-action:", apiError);
      const errorMessage = apiError instanceof Error ? apiError.message : "Unknown error";
      res.status(500).json({
        status: "error",
        message: `Failed to execute action: ${errorMessage}`,
      });
    }
  });

  // Execute a bot's turn - called by client when nextPlayerIsBot is true
  router.post<
    unknown,
    | {
        success: boolean;
        gameState?: unknown;
        actions?: unknown[];
        layout?: unknown;
        matchId?: number;
        playerId?: number;
        botAction?: string;
        nextPlayerIsBot?: boolean;
        nextPlayerId?: number | null;
      }
    | { status: string; message: string },
    { matchId: number; playerId: number }
  >("/api/game/bot-play", async (req, res): Promise<void> => {
    const { matchId, playerId } = req.body;

    if (!matchId || typeof matchId !== "number") {
      res.status(400).json({
        status: "error",
        message: "matchId is required and must be a number",
      });
      return;
    }

    if (!playerId || typeof playerId !== "number") {
      res.status(400).json({
        status: "error",
        message: "playerId is required and must be a number",
      });
      return;
    }

    try {
      const apiConfigResult = await getApiConfig(context.subredditName, settings);
      if (!apiConfigResult.ok) {
        res.status(apiConfigResult.status).json({ status: "error", message: apiConfigResult.error });
        return;
      }
      const { apiBaseUrl, apiKey } = apiConfigResult.config;

      console.log(`🤖 Executing bot turn for player ${playerId} in match ${matchId}`);

      const botResponse = await fetch(`${apiBaseUrl}/api/external/matches/bot-play`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey,
        },
        body: JSON.stringify({
          matchId,
          playerId,
        }),
      });

      if (!botResponse.ok) {
        const errorText = await botResponse.text();
        console.error(`Bot play failed: ${botResponse.status} ${errorText}`);
        res.status(botResponse.status).json({
          status: "error",
          message: `Failed to execute bot action: ${errorText}`,
        });
        return;
      }

      const botData = (await botResponse.json()) as {
        success: boolean;
        gameState?: unknown;
        actions?: unknown[];
        layout?: unknown;
        matchId?: number;
        playerId?: number;
        botAction?: string;
        nextPlayerIsBot?: boolean;
        nextPlayerId?: number | null;
      };

      // Send realtime events for the bot's action
      if (botData.success && botData.botAction && matchId) {
        try {
          // Send player_action_executed event for bot
          const playerActionEvent = {
            type: "player_action_executed",
            data: {
              playerSlot: playerId,
              actionName: botData.botAction,
              success: true,
            },
            matchId,
            timestamp: new Date().toISOString(),
          };
          await realtime.send(`match-${matchId}`, JSON.parse(JSON.stringify(playerActionEvent)));

          // Send all game events from the response
          const gameState = botData.gameState as
            | { events?: Array<{ type: string; data: Record<string, unknown> }> }
            | undefined;
          const events = gameState?.events || [];
          for (const event of events) {
            const matchEvent = {
              type: event.type,
              data: event.data || {},
              matchId,
              timestamp: new Date().toISOString(),
            };
            await realtime.send(`match-${matchId}`, JSON.parse(JSON.stringify(matchEvent)));
          }

          console.log(`✅ Bot ${playerId} executed: ${botData.botAction}`);
        } catch (realtimeError) {
          console.error("Failed to send bot realtime events:", realtimeError);
        }
      }

      // If nextPlayerIsBot is true, the client will need to call bot-play again
      if (botData.nextPlayerIsBot) {
        console.log(`🤖 Another bot player ${botData.nextPlayerId} is next - client should call bot-play again`);
      }

      res.json(botData);
    } catch (apiError) {
      console.error("Error calling external API bot-play:", apiError);
      const errorMessage = apiError instanceof Error ? apiError.message : "Unknown error";
      res.status(500).json({
        status: "error",
        message: `Failed to execute bot action: ${errorMessage}`,
      });
    }
  });

  // Get action progress for a match (for polling during long-running actions)
  router.get<
    unknown,
    { progress: { stage: string; message: string; timestamp: string } | null } | { status: string; message: string },
    unknown,
    { matchId?: string }
  >("/api/match/progress", async (req, res): Promise<void> => {
    const { matchId } = req.query;

    if (!matchId || typeof matchId !== "string") {
      res.status(400).json({
        status: "error",
        message: "matchId is required",
      });
      return;
    }

    const matchIdNum = Number.parseInt(matchId, 10);
    if (Number.isNaN(matchIdNum)) {
      res.status(400).json({
        status: "error",
        message: "matchId must be a number",
      });
      return;
    }

    try {
      const apiConfigResult = await getApiConfig(context.subredditName, settings);
      if (!apiConfigResult.ok) {
        res.status(apiConfigResult.status).json({ status: "error", message: apiConfigResult.error });
        return;
      }
      const { apiBaseUrl, apiKey } = apiConfigResult.config;

      const progressResponse = await fetch(
        `${apiBaseUrl}/api/external/matches/${matchIdNum}/progress`,
        {
          method: "GET",
          headers: {
            "X-API-Key": apiKey,
          },
        },
      );

      if (!progressResponse.ok) {
        const errorText = await progressResponse.text();
        console.error(`Failed to get progress: ${progressResponse.status} ${errorText}`);
        res.status(progressResponse.status).json({
          status: "error",
          message: `Failed to get progress: ${errorText}`,
        });
        return;
      }

      const progressData = (await progressResponse.json()) as {
        progress: { stage: string; message: string; timestamp: string } | null;
      };

      res.json(progressData);
    } catch (apiError) {
      console.error("Error calling external API progress:", apiError);
      const errorMessage = apiError instanceof Error ? apiError.message : "Unknown error";
      res.status(500).json({
        status: "error",
        message: `Failed to get progress: ${errorMessage}`,
      });
    }
  });

  router.get("/api/leaderboard", async (req, res): Promise<void> => {
    console.log("🏆🏆🏆 [Leaderboard] Reddit server endpoint HIT 🏆🏆🏆");
    console.log("[Leaderboard] Query params:", req.query);
    
    const { gameSlug, limit, refresh } = req.query;
    const shouldRefresh = refresh === "true";

    if (!gameSlug || typeof gameSlug !== "string") {
      res.status(400).json({
        status: "error",
        message: "gameSlug is required",
      });
      return;
    }

    // Check cache first (unless refresh is requested)
    const leaderboardCacheKey = context.postId ? getLeaderboardCacheKey(context.postId) : null;
    if (!shouldRefresh && leaderboardCacheKey) {
      try {
        const cachedLeaderboard = await redis.get(leaderboardCacheKey);
        if (cachedLeaderboard) {
          console.log(`[Leaderboard] ✅ Cache hit for post ${context.postId}`);
          res.json(JSON.parse(cachedLeaderboard));
          return;
        }
      } catch (cacheError) {
        console.error("Error reading leaderboard cache:", cacheError);
      }
    }

    if (shouldRefresh) {
      console.log(`[Leaderboard] 🔄 Refresh requested for post ${context.postId}`);
    }

    try {
      const apiConfigResult = await getApiConfig(context.subredditName, settings);
      if (!apiConfigResult.ok) {
        res.status(apiConfigResult.status).json({ status: "error", message: apiConfigResult.error });
        return;
      }
      const { apiBaseUrl, apiKey } = apiConfigResult.config;

      // Get date from post metadata to filter leaderboard by date
      let date: string | undefined;
      if (context.postData) {
        const postData = context.postData as { date?: string };
        date = postData.date;
      } else if (context.postId && getPostById) {
        try {
          const post = await getPostById(context.postId);
          const postData = (await post.getPostData()) as { date?: string } | null;
          date = postData?.date;
        } catch (postError) {
          console.error("Error accessing post metadata:", postError);
        }
      }

      const queryParams = new URLSearchParams({
        gameSlug,
      });
      if (limit && typeof limit === "string") {
        queryParams.append("limit", limit);
      }
      if (date) {
        queryParams.append("date", date);
      }

      // Step 1: Fetch leaderboard WITHOUT data URLs (fast - just metadata)
      queryParams.append("uncachedAvatars", ""); // Empty = no data URLs
      const fetchUrl = `${apiBaseUrl}/api/external/leaderboard?${queryParams.toString()}`;
      console.log(`🏆 [Leaderboard] Fetching from external API: ${fetchUrl}`);
      
      const leaderboardResponse = await fetch(fetchUrl, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey,
        },
      });

      console.log(`🏆 [Leaderboard] External API response status: ${leaderboardResponse.status}`);

      if (!leaderboardResponse.ok) {
        const errorText = await leaderboardResponse.text();
        console.error(`Failed to get leaderboard: ${leaderboardResponse.status} ${errorText}`);
        res.status(leaderboardResponse.status).json({
          status: "error",
          message: `Failed to get leaderboard: ${errorText}`,
        });
        return;
      }

      let leaderboardData = (await leaderboardResponse.json()) as LeaderboardEntry[];
      console.log(`🏆 [Leaderboard] Received ${leaderboardData.length} entries from external API`);

      if (media && Array.isArray(leaderboardData)) {
        // Step 2: Check cache - find which avatars are NOT cached
        const uncachedFilenames = await getUncachedAvatarFilenames(leaderboardData, redis);

        // Step 3: If any uncached, fetch again with those filenames to get data URLs
        if (uncachedFilenames.length > 0) {
          const queryParamsWithUncached = new URLSearchParams({
            gameSlug,
            uncachedAvatars: uncachedFilenames.join(","),
          });
          if (limit && typeof limit === "string") {
            queryParamsWithUncached.append("limit", limit);
          }
          if (date) {
            queryParamsWithUncached.append("date", date);
          }

          const uncachedResponse = await fetch(
            `${apiBaseUrl}/api/external/leaderboard?${queryParamsWithUncached.toString()}`,
            {
              method: "GET",
              headers: {
                "Content-Type": "application/json",
                "X-API-Key": apiKey,
              },
            },
          );

          if (uncachedResponse.ok) {
            leaderboardData = (await uncachedResponse.json()) as LeaderboardEntry[];
          }
        }

        // Step 4: Process avatars (upload to CDN, return cached/data URLs)
        const processed = await processLeaderboardAvatars(leaderboardData, { media, redis });

        // Cache the processed leaderboard
        if (leaderboardCacheKey) {
          try {
            await redis.set(leaderboardCacheKey, JSON.stringify(processed));
            await redis.expire(leaderboardCacheKey, CACHE_TTL_SECONDS);
            console.log(`[Leaderboard] 💾 Cached leaderboard for post ${context.postId}`);
          } catch (cacheError) {
            console.error("Error caching leaderboard:", cacheError);
          }
        }

        res.json(processed);
      } else {
        // No media API available - null out S3 URLs (never expose them to Reddit)
        const sanitized = leaderboardData.map((entry) => ({
          ...entry,
          avatarUrl: entry.avatarUrl && !entry.avatarUrl.includes(".s3.") ? entry.avatarUrl : null,
        }));

        // Cache even the sanitized version
        if (leaderboardCacheKey) {
          try {
            await redis.set(leaderboardCacheKey, JSON.stringify(sanitized));
            await redis.expire(leaderboardCacheKey, CACHE_TTL_SECONDS);
            console.log(`[Leaderboard] 💾 Cached leaderboard for post ${context.postId}`);
          } catch (cacheError) {
            console.error("Error caching leaderboard:", cacheError);
          }
        }

        res.json(sanitized);
      }
    } catch (apiError) {
      console.error("Error calling external API leaderboard:", apiError);
      const errorMessage = apiError instanceof Error ? apiError.message : "Unknown error";
      res.status(500).json({
        status: "error",
        message: `Failed to get leaderboard: ${errorMessage}`,
      });
    }
  });

  // Get game stats for splash screen (recent players + top score)
  router.get("/api/game-stats", async (req, res): Promise<void> => {
    const { gameSlug } = req.query;

    if (!gameSlug || typeof gameSlug !== "string") {
      res.status(400).json({
        status: "error",
        message: "gameSlug is required",
      });
      return;
    }

    try {
      const apiConfigResult = await getApiConfig(context.subredditName, settings);
      if (!apiConfigResult.ok) {
        res.status(apiConfigResult.status).json({ status: "error", message: apiConfigResult.error });
        return;
      }
      const { apiBaseUrl, apiKey } = apiConfigResult.config;

      const statsResponse = await fetch(
        `${apiBaseUrl}/api/external/game-stats?gameSlug=${encodeURIComponent(gameSlug)}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": apiKey,
          },
        },
      );

      if (!statsResponse.ok) {
        const errorText = await statsResponse.text();
        console.error(`Failed to get game stats: ${statsResponse.status} ${errorText}`);
        res.status(statsResponse.status).json({
          status: "error",
          message: `Failed to get game stats: ${errorText}`,
        });
        return;
      }

      const data = await statsResponse.json();
      res.json(data);
    } catch (apiError) {
      console.error("Error calling external API game-stats:", apiError);
      const errorMessage = apiError instanceof Error ? apiError.message : "Unknown error";
      res.status(500).json({
        status: "error",
        message: `Failed to get game stats: ${errorMessage}`,
      });
    }
  });

  router.get("/api/external-posts/previous", async (req, res): Promise<void> => {
    const { gameSlug, currentDate, limit, userId } = req.query;

    if (!gameSlug || typeof gameSlug !== "string") {
      res.status(400).json({
        status: "error",
        message: "gameSlug is required",
      });
      return;
    }

    if (!currentDate || typeof currentDate !== "string") {
      res.status(400).json({
        status: "error",
        message: "currentDate is required",
      });
      return;
    }

    try {
      const apiBaseUrl = getExternalApiBaseUrl(context.subredditName);
      if (!settings) {
        console.error("Settings API not available (likely running in local dev)");
        res.status(500).json({
          status: "error",
          message: "Settings API not available",
        });
        return;
      }

      const apiKey = await settings.get("fifthDoorApiKey");
      if (!apiKey || typeof apiKey !== "string") {
        console.error("fifthDoorApiKey is not configured in app settings.");
        res.status(500).json({
          status: "error",
          message: "API key not configured",
        });
        return;
      }

      const queryParams = new URLSearchParams({
        gameSlug,
        currentDate,
        platform: "reddit",
      });
      if (context.subredditName) {
        queryParams.append("subredditName", context.subredditName);
      }
      if (limit && typeof limit === "string") {
        queryParams.append("limit", limit);
      }
      if (userId && typeof userId === "string") {
        queryParams.append("userId", userId);
      }

      const postsResponse = await fetch(
        `${apiBaseUrl}/api/external/external-posts/previous?${queryParams.toString()}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": apiKey,
          },
        },
      );

      if (!postsResponse.ok) {
        const errorText = await postsResponse.text();
        console.error(`Failed to get previous posts: ${postsResponse.status} ${errorText}`);
        res.status(postsResponse.status).json({
          status: "error",
          message: `Failed to get previous posts: ${errorText}`,
        });
        return;
      }

      const postsData = await postsResponse.json();
      res.json(postsData);
    } catch (apiError) {
      console.error("Error calling external API reddit-posts/previous:", apiError);
      const errorMessage = apiError instanceof Error ? apiError.message : "Unknown error";
      res.status(500).json({
        status: "error",
        message: `Failed to get previous posts: ${errorMessage}`,
      });
    }
  });

  // Recommended games temporarily disabled - return empty array
  router.get("/api/games/recommended", async (_req, res): Promise<void> => {
    res.json({ games: [] });
  });

  router.get<unknown, { slugs: string[] } | { status: string; message: string }>(
    "/api/assets/slugs",
    async (req, res): Promise<void> => {
      const { gameVersionId } = req.query;

      if (!gameVersionId || typeof gameVersionId !== "string") {
        res.status(400).json({
          status: "error",
          message: "gameVersionId is required",
        });
        return;
      }

      try {
        const apiConfigResult = await getApiConfig(context.subredditName, settings);
        if (!apiConfigResult.ok) {
          res.status(apiConfigResult.status).json({ status: "error", message: apiConfigResult.error });
          return;
        }
        const { apiBaseUrl, apiKey } = apiConfigResult.config;

        const assetsResponse = await fetch(
          `${apiBaseUrl}/api/external/assets/slugs?gameVersionId=${encodeURIComponent(gameVersionId)}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              "X-API-Key": apiKey,
            },
          },
        );

        if (!assetsResponse.ok) {
          const errorText = await assetsResponse.text();
          console.error(`Failed to get asset slugs: ${assetsResponse.status} ${errorText}`);
          res.status(assetsResponse.status).json({
            status: "error",
            message: `Failed to get asset slugs: ${errorText}`,
          });
          return;
        }

        const data = (await assetsResponse.json()) as { slugs: string[] };
        res.json(data);
      } catch (apiError) {
        console.error("Error calling external API assets/slugs:", apiError);
        const errorMessage = apiError instanceof Error ? apiError.message : "Unknown error";
        res.status(500).json({
          status: "error",
          message: `Failed to get asset slugs: ${errorMessage}`,
        });
      }
    },
  );

  // Get game assets with Reddit-hosted URLs
  // Fetches assets from S3, uploads to Reddit's CDN, caches the mapping
  router.get("/api/assets", async (req, res): Promise<void> => {
    const { gameVersionId } = req.query;

    if (!gameVersionId || typeof gameVersionId !== "string") {
      res.status(400).json({
        status: "error",
        message: "gameVersionId is required",
      });
      return;
    }

    // Check cache first for the full processed asset map
    const assetsCacheKey = getAssetsCacheKey(gameVersionId);
    try {
      const cachedAssets = await redis.get(assetsCacheKey);
      if (cachedAssets) {
        console.log(`[Assets] ✅ Cache hit for gameVersionId ${gameVersionId}`);
        res.json(JSON.parse(cachedAssets));
        return;
      }
    } catch (cacheError) {
      console.error("Error reading assets cache:", cacheError);
    }

    try {
      const apiConfigResult = await getApiConfig(context.subredditName, settings);
      if (!apiConfigResult.ok) {
        res.status(apiConfigResult.status).json({ status: "error", message: apiConfigResult.error });
        return;
      }
      const { apiBaseUrl, apiKey } = apiConfigResult.config;

      // Step 1: Fetch assets WITHOUT data URLs (fast - just metadata)
      const assetsResponse = await fetch(
        `${apiBaseUrl}/api/external/assets?gameVersionId=${encodeURIComponent(gameVersionId)}&uncachedSlugs=`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "X-API-Key": apiKey,
          },
        },
      );

      if (!assetsResponse.ok) {
        const errorText = await assetsResponse.text();
        console.error(`Failed to get assets: ${assetsResponse.status} ${errorText}`);
        res.status(assetsResponse.status).json({
          status: "error",
          message: `Failed to get assets: ${errorText}`,
        });
        return;
      }

      let data = (await assetsResponse.json()) as { assets: ExternalAsset[] };

      if (media && Array.isArray(data.assets)) {
        // Step 2: Check cache - find which assets are NOT cached
        const uncachedSlugs = await getUncachedAssetSlugs(data.assets, redis);

        // Step 3: If any uncached, fetch again with those slugs to get data URLs
        if (uncachedSlugs.length > 0) {
          const uncachedResponse = await fetch(
            `${apiBaseUrl}/api/external/assets?gameVersionId=${encodeURIComponent(gameVersionId)}&uncachedSlugs=${encodeURIComponent(uncachedSlugs.join(","))}`,
            {
              method: "GET",
              headers: {
                "Content-Type": "application/json",
                "X-API-Key": apiKey,
              },
            },
          );

          if (uncachedResponse.ok) {
            data = (await uncachedResponse.json()) as { assets: ExternalAsset[] };
          }
        }

        // Step 4: Process assets (upload to CDN, return cached/data URLs)
        const assetMap = await processGameAssets(data.assets, { media, redis });
        const response = { assets: assetMap };

        // Cache the full response
        try {
          await redis.set(assetsCacheKey, JSON.stringify(response));
          await redis.expire(assetsCacheKey, CACHE_TTL_SECONDS);
          console.log(`[Assets] 💾 Cached assets for gameVersionId ${gameVersionId}`);
        } catch (cacheError) {
          console.error("Error caching assets:", cacheError);
        }

        res.json(response);
      } else {
        // No media API - use data URLs directly (need to fetch with all data URLs)
        const fullResponse = await fetch(
          `${apiBaseUrl}/api/external/assets?gameVersionId=${encodeURIComponent(gameVersionId)}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              "X-API-Key": apiKey,
            },
          },
        );
        if (fullResponse.ok) {
          data = (await fullResponse.json()) as { assets: ExternalAsset[] };
        }
        const assetMap: Record<string, string | null> = {};
        for (const asset of data.assets) {
          assetMap[asset.slug] = asset.dataUrl;
        }
        const response = { assets: assetMap };

        // Cache the full response
        try {
          await redis.set(assetsCacheKey, JSON.stringify(response));
          await redis.expire(assetsCacheKey, CACHE_TTL_SECONDS);
          console.log(`[Assets] 💾 Cached assets for gameVersionId ${gameVersionId}`);
        } catch (cacheError) {
          console.error("Error caching assets:", cacheError);
        }

        res.json(response);
      }
    } catch (apiError) {
      console.error("Error calling external API:", apiError);
      const errorMessage = apiError instanceof Error ? apiError.message : "Unknown error";
      res.status(500).json({
        status: "error",
        message: `Failed to get assets: ${errorMessage}`,
      });
    }
  });

  // ============================================================================
  // User Settings Endpoint
  // ============================================================================

  router.patch<
    unknown,
    { id: string; settings: { showInLeaderboard?: boolean } } | { status: string; message: string },
    { userId: string; showInLeaderboard?: boolean }
  >("/api/user/settings", async (req, res): Promise<void> => {
    const { userId, showInLeaderboard } = req.body;

    if (!userId || typeof userId !== "string") {
      res.status(400).json({
        status: "error",
        message: "userId is required",
      });
      return;
    }

    if (showInLeaderboard !== undefined && typeof showInLeaderboard !== "boolean") {
      res.status(400).json({
        status: "error",
        message: "showInLeaderboard must be a boolean",
      });
      return;
    }

    try {
      const apiConfigResult = await getApiConfig(context.subredditName, settings);
      if (!apiConfigResult.ok) {
        res.status(apiConfigResult.status).json({ status: "error", message: apiConfigResult.error });
        return;
      }
      const { apiBaseUrl, apiKey } = apiConfigResult.config;

      const settingsResponse = await fetch(`${apiBaseUrl}/api/external/users/${userId}/settings`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey,
        },
        body: JSON.stringify({ showInLeaderboard }),
      });

      if (!settingsResponse.ok) {
        const errorText = await settingsResponse.text();
        console.error(`Failed to update user settings: ${settingsResponse.status} ${errorText}`);
        res.status(settingsResponse.status).json({
          status: "error",
          message: `Failed to update settings: ${errorText}`,
        });
        return;
      }

      const settingsData = (await settingsResponse.json()) as {
        id: string;
        settings: { showInLeaderboard?: boolean };
      };

      console.log(`[UserSettings] ✅ Updated settings for user ${userId}:`, settingsData.settings);

      res.json(settingsData);
    } catch (apiError) {
      console.error("Error calling external API user/settings:", apiError);
      const errorMessage = apiError instanceof Error ? apiError.message : "Unknown error";
      res.status(500).json({
        status: "error",
        message: `Failed to update settings: ${errorMessage}`,
      });
    }
  });

  // ============================================================================
  // Analytics Endpoint
  // ============================================================================

  router.post("/api/analytics", async (req, res): Promise<void> => {
    const { event, userId, properties } = req.body as {
      event?: string;
      userId?: string;
      properties?: Record<string, unknown>;
    };

    if (!event || typeof event !== "string") {
      res.status(400).json({ status: "error", message: "event is required" });
      return;
    }
    if (!userId || typeof userId !== "string") {
      res.status(400).json({ status: "error", message: "userId is required" });
      return;
    }

    const apiConfigResult = await getApiConfig(context.subredditName, settings);
    if (!apiConfigResult.ok) {
      res.status(apiConfigResult.status).json({
        status: "error",
        message: apiConfigResult.error,
      });
      return;
    }

    const { apiBaseUrl, apiKey } = apiConfigResult.config;
    await sendExternalAnalyticsEvent({
      apiBaseUrl,
      apiKey,
      userId,
      event,
      properties,
      subredditName: context.subredditName,
      postId: context.postId,
    });

    res.json({ status: "ok" });
  });

  // Get icon data from Iconify API (proxied through external API for Reddit webview)
  router.get("/api/icons", async (req, res): Promise<void> => {
    const { icon } = req.query;

    if (!icon || typeof icon !== "string") {
      res.status(400).json({
        status: "error",
        message: "icon parameter is required (e.g., mdi:heart)",
      });
      return;
    }

    // Check cache first
    const iconCacheKey = getIconCacheKey(icon);
    try {
      const cachedIconData = await redis.get(iconCacheKey);
      if (cachedIconData) {
        console.log(`[Icons] ✅ Cache hit for ${icon}`);
        res.json(JSON.parse(cachedIconData));
        return;
      }
    } catch (cacheError) {
      console.error("Error reading icon cache:", cacheError);
    }

    try {
      const apiConfigResult = await getApiConfig(context.subredditName, settings);
      if (!apiConfigResult.ok) {
        res.status(apiConfigResult.status).json({ status: "error", message: apiConfigResult.error });
        return;
      }
      const { apiBaseUrl, apiKey } = apiConfigResult.config;

      // Fetch from external API endpoint (which proxies to Iconify)
      const externalUrl = `${apiBaseUrl}/api/external/icons?icon=${encodeURIComponent(icon)}`;
      console.log(`[Icons] Fetching from external API: ${externalUrl}`);

      const externalResponse = await fetch(externalUrl, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "X-API-Key": apiKey,
        },
      });

      if (!externalResponse.ok) {
        const errorText = await externalResponse.text();
        console.error(`[Icons] External API returned ${externalResponse.status}: ${errorText}`);
        res.status(externalResponse.status).json({
          status: "error",
          message: `Failed to fetch icon: ${errorText}`,
        });
        return;
      }

      const iconData = await externalResponse.json();

      // Cache the icon data (cache for 7 days - icons don't change often)
      try {
        await redis.set(iconCacheKey, JSON.stringify(iconData));
        await redis.expire(iconCacheKey, 7 * 24 * 60 * 60); // 7 days
      } catch (cacheError) {
        console.error("Error caching icon data:", cacheError);
        // Continue even if caching fails
      }

      console.log(`[Icons] ✅ Fetched and cached ${icon}`);
      res.json(iconData);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Unknown error";
      console.error(`[Icons] Failed to fetch icon ${icon}:`, errorMessage);
      res.status(500).json({
        status: "error",
        message: `Failed to fetch icon: ${errorMessage}`,
      });
    }
  });
}
