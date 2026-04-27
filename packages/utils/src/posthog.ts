import { logger } from "@fifth-door/logger";
import { PostHog } from "posthog-node";
import {
  AnalyticsEvents,
  type CaptureGameCompletedEventOptions,
  type CaptureGameStartedEventOptions,
  type CapturePostGameCTAEventOptions,
  CTALinkType,
  Platform,
  type RedditEventProperties,
} from "./analytics-constants";

// Re-export constants and types for convenience
export {
  AnalyticsEvents,
  CTALinkType,
  Platform,
  type CaptureGameCompletedEventOptions,
  type CaptureGameStartedEventOptions,
  type CapturePostGameCTAEventOptions,
  type RedditEventProperties,
};

let posthogClient: PostHog | null = null;

function getPostHogClient(): PostHog | null {
  const apiKey = process.env.POSTHOG_API_KEY;

  if (!apiKey) {
    logger.warn("PostHog API key not configured - analytics disabled");
    return null;
  }

  if (!posthogClient) {
    posthogClient = new PostHog(apiKey);
    logger.info("PostHog client initialized");
  }

  return posthogClient;
}

export interface CaptureEventOptions {
  distinctId: string;
  event: string;
  platform: Platform;
  properties?: Record<string, unknown>;
}

/**
 * Capture an analytics event to PostHog.
 *
 * @param distinctId - The unique identifier for the user/session. In PostHog, this is the user ID.
 *   For web platform: use the authenticated user's ID (e.g., `context.user.id.toString()`).
 *   For reddit platform:
 *      When a Reddit user is logged in, events use reddit:${username} as the distinctId
 *      If the username isn't available (anonymous), it falls back to reddit:${subreddit}:${postId}.
 *   PostHog uses this to track events per user and can merge anonymous events when a user logs in.
 */
export function captureEvent({
  distinctId,
  event,
  platform,
  properties,
}: CaptureEventOptions): void {
  const client = getPostHogClient();

  if (!client) {
    logger.debug(`PostHog disabled - would have captured: ${event}`);
    return;
  }

  // Determine environment (dev vs production)
  const isDevelopment = process.env.NODE_ENV !== "production";
  const environment = isDevelopment ? "development" : "production";

  try {
    client.capture({
      distinctId,
      event,
      properties: {
        ...properties,
        platform,
        environment,
      },
    });
    client.flush();
    logger.debug(`PostHog event captured: ${event}`, {
      distinctId,
      platform,
      environment,
      properties,
    });
  } catch (error) {
    logger.error("Failed to capture PostHog event", { event, error });
  }
}

interface IsFeatureEnabledOptions {
  distinctId: string;
  featureFlag: string;
  defaultValue?: boolean;
}

export async function isFeatureEnabled({
  distinctId,
  featureFlag,
  defaultValue = false,
}: IsFeatureEnabledOptions): Promise<boolean> {
  const client = getPostHogClient();

  if (!client) {
    logger.debug(`PostHog disabled - using default value for feature flag: ${featureFlag}`);
    return defaultValue;
  }

  try {
    logger.info(`Checking PostHog feature flag '${featureFlag}' for distinctId: '${distinctId}'`);
    const isEnabled = await client.isFeatureEnabled(featureFlag, distinctId);
    logger.info(`PostHog returned: ${isEnabled} (type: ${typeof isEnabled})`);
    const result = isEnabled ?? defaultValue;
    logger.info(`Feature flag '${featureFlag}' for ${distinctId}: ${result}`);
    return result;
  } catch (error) {
    logger.error("Failed to check PostHog feature flag", { featureFlag, error });
    return defaultValue;
  }
}

export async function shutdownPostHog(): Promise<void> {
  if (posthogClient) {
    await posthogClient.shutdown();
    posthogClient = null;
    logger.info("PostHog client shutdown");
  }
}

// ============================================================================
// Helper functions for capturing specific events to PostHog. Ensures consistent event properties
// ============================================================================

export function captureGameStartedEvent(options: CaptureGameStartedEventOptions): void {
  const properties: Record<string, unknown> = {
    matchId: options.matchId,
    gameSlug: options.gameSlug,
  };

  // Add Reddit-specific properties if platform is Reddit
  if (options.platform === Platform.REDDIT && options.redditProperties) {
    if (options.redditProperties.subreddit !== undefined) {
      properties.subreddit = options.redditProperties.subreddit;
    }
    if (options.redditProperties.postId !== undefined) {
      properties.postId = options.redditProperties.postId;
    }
  }

  captureEvent({
    distinctId: options.distinctId,
    event: AnalyticsEvents.GAME_STARTED,
    platform: options.platform,
    properties,
  });
}

export function captureGameCompletedEvent(options: CaptureGameCompletedEventOptions): void {
  const properties: Record<string, unknown> = {
    matchId: options.matchId,
    gameSlug: options.gameSlug,
    won: options.won,
  };

  // Add Reddit-specific properties if platform is Reddit
  if (options.platform === Platform.REDDIT && options.redditProperties) {
    if (options.redditProperties.subreddit !== undefined) {
      properties.subreddit = options.redditProperties.subreddit;
    }
    if (options.redditProperties.postId !== undefined) {
      properties.postId = options.redditProperties.postId;
    }
  }

  captureEvent({
    distinctId: options.distinctId,
    event: AnalyticsEvents.GAME_COMPLETED,
    platform: options.platform,
    properties,
  });
}

export function capturePostGameCTAEvent(options: CapturePostGameCTAEventOptions): void {
  const properties: Record<string, unknown> = {
    linkType: options.linkType,
    gameSlug: options.gameSlug,
  };

  if (options.clickedGameSlug !== undefined) {
    properties.clickedGameSlug = options.clickedGameSlug;
  }

  // Add Reddit-specific properties if platform is Reddit
  if (options.platform === Platform.REDDIT && options.redditProperties) {
    if (options.redditProperties.subreddit !== undefined) {
      properties.subreddit = options.redditProperties.subreddit;
    }
    if (options.redditProperties.postId !== undefined) {
      properties.postId = options.redditProperties.postId;
    }
  }

  captureEvent({
    distinctId: options.distinctId,
    event: AnalyticsEvents.CTA_CLICKED,
    platform: options.platform,
    properties,
  });
}

export interface CaptureDenoExecutionEventOptions {
  action: string;
  gameSlug?: string;
  success: boolean;
  // Latency breakdown in milliseconds
  executionTimeMs: number;
  queueWaitMs?: number;
  bundleLoadMs?: number;
  serviceCallMs?: number;
  serviceCallCount?: number;
  // Total round-trip from Node.js perspective
  totalRoundTripMs: number;
}

/**
 * Capture Deno execution latency metrics.
 * Non-blocking - fires and forgets to PostHog.
 */
export function captureDenoExecutionEvent(options: CaptureDenoExecutionEventOptions): void {
  captureEvent({
    distinctId: "system", // Server-side metric, not user-specific
    event: AnalyticsEvents.DENO_EXECUTION,
    platform: Platform.WEB, // Server-side, using WEB as default
    properties: {
      action: options.action,
      gameSlug: options.gameSlug,
      success: options.success,
      executionTimeMs: options.executionTimeMs,
      queueWaitMs: options.queueWaitMs ?? 0,
      bundleLoadMs: options.bundleLoadMs ?? 0,
      serviceCallMs: options.serviceCallMs ?? 0,
      serviceCallCount: options.serviceCallCount ?? 0,
      totalRoundTripMs: options.totalRoundTripMs,
      // Calculated overhead (socket + serialization)
      overheadMs:
        options.totalRoundTripMs -
        options.executionTimeMs -
        (options.queueWaitMs ?? 0) -
        (options.bundleLoadMs ?? 0),
    },
  });
}
