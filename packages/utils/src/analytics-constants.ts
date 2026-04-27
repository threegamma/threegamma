/**
 * Browser-safe analytics constants.
 * This file only exports constants and types, no Node.js dependencies.
 */

// Event name constants - unified across platforms
export const AnalyticsEvents = {
  GAME_VIEWED: "game_viewed",
  GAME_STARTED: "game_started",
  GAME_COMPLETED: "game_completed",
  CTA_CLICKED: "cta_clicked",
  // Server-side metrics
  DENO_EXECUTION: "deno_execution",
} as const;

export enum Platform {
  WEB = "web",
  REDDIT = "reddit",
}

// Link types for the CTA_CLICKED event
export enum CTALinkType {
  MAIN_SITE = "main_site",
  DISCORD = "discord",
  RECOMMENDED_GAME = "recommended_game",
  PREVIOUS_DAY = "previous_day",
}

// Type definitions for event options
export interface RedditEventProperties {
  subreddit?: string;
  postId?: string;
}

export interface CaptureGameStartedEventOptions {
  distinctId: string;
  matchId: number;
  gameSlug: string;
  platform: Platform;
  redditProperties?: RedditEventProperties;
}

export interface CaptureGameCompletedEventOptions {
  distinctId: string;
  matchId: number;
  gameSlug: string;
  won: boolean;
  platform: Platform;
  redditProperties?: RedditEventProperties;
}

export interface CapturePostGameCTAEventOptions {
  distinctId: string;
  linkType: CTALinkType;
  gameSlug: string;
  clickedGameSlug?: string;
  platform: Platform;
  redditProperties?: RedditEventProperties;
}
