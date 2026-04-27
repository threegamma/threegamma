import { z } from "zod";
import { LEADERBOARD_MODE_SCHEMA } from "./matchOutcome";
import { PLAY_STYLE_SCHEMA } from "./playStyle";

export const PUZZLE_FEED_ITEM_SCHEMA = z.object({
  id: z.number(),
  slug: z.string(),
  title: z.string(),
  subtitle: z.string(),
  coverImageUrl: z.string().nullish(),
  chromeColor: z.string().nullish(),
  minPlayers: z.number(),
  maxPlayers: z.number(),
  estimatedDurationMinutes: z.number().nullable(),
  ownerUsername: z.string().nullable(),
  ownerAvatarUrl: z.string().nullish(),
  playStyle: PLAY_STYLE_SCHEMA,
  leaderboardMode: LEADERBOARD_MODE_SCHEMA.nullish(),
  tags: z.array(z.string()),
  isSaved: z.boolean(),
  isCompleted: z.boolean(),
  lastScore: z.number().nullish(),
});

export type PuzzleFeedItem = z.infer<typeof PUZZLE_FEED_ITEM_SCHEMA>;

export const PUZZLE_FEED_INPUT_SCHEMA = z.object({
  cursor: z.number().nullish(),
  limit: z.number().min(1).max(50).default(20),
  cadence: z.enum(["daily", "weekly", "infinite"]).nullish(),
  search: z.string().nullish(),
});

export type PuzzleFeedInput = z.infer<typeof PUZZLE_FEED_INPUT_SCHEMA>;

export const PUZZLE_FEED_OUTPUT_SCHEMA = z.object({
  items: z.array(PUZZLE_FEED_ITEM_SCHEMA),
  nextCursor: z.number().nullish(),
});

export type PuzzleFeedOutput = z.infer<typeof PUZZLE_FEED_OUTPUT_SCHEMA>;

export const PUZZLE_PREVIOUS_DAYS_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  limit: z.number().min(1).max(30).default(14),
});

export const PUZZLE_PREVIOUS_DAY_SCHEMA = z.object({
  date: z.string(),
  status: z.enum(["unplayed", "active", "completed"]),
});

export const PUZZLE_PREVIOUS_DAYS_OUTPUT_SCHEMA = z.object({
  days: z.array(PUZZLE_PREVIOUS_DAY_SCHEMA),
});

export type PuzzlePreviousDaysInput = z.infer<typeof PUZZLE_PREVIOUS_DAYS_INPUT_SCHEMA>;
export type PuzzlePreviousDay = z.infer<typeof PUZZLE_PREVIOUS_DAY_SCHEMA>;
export type PuzzlePreviousDaysOutput = z.infer<typeof PUZZLE_PREVIOUS_DAYS_OUTPUT_SCHEMA>;
