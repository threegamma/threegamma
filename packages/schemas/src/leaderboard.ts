import { z } from "zod";
import { LEADERBOARD_SCOPE_SCHEMA } from "./friends";

export const GET_LEADERBOARD_INPUT_SCHEMA = z.object({
  gameId: z.number(),
  limit: z.number().min(1).max(100).optional(),
  date: z.string().optional(),
  scope: LEADERBOARD_SCOPE_SCHEMA.optional(),
});

export const GET_USER_STATS_INPUT_SCHEMA = z.object({
  userId: z.string(),
  gameId: z.number(),
});

export const GET_USER_MATCH_HISTORY_INPUT_SCHEMA = z.object({
  userId: z.string(),
  gameId: z.number(),
  limit: z.number().min(1).max(50).optional(),
});

export const GET_USER_RANK_INPUT_SCHEMA = z.object({
  userId: z.string(),
  gameId: z.number(),
  date: z.string().optional(),
});

export const USER_RANK_SCHEMA = z.object({
  rank: z.number().nullable(),
});

export const LEADERBOARD_ENTRY_BASE_SCHEMA = z.object({
  userId: z.string(),
  username: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  rank: z.number(),
  bestTime: z.number().nullable(),
});

export const COMPETITIVE_LEADERBOARD_ENTRY_SCHEMA = LEADERBOARD_ENTRY_BASE_SCHEMA.extend({
  wins: z.number(),
  losses: z.number(),
  totalMatches: z.number(),
  winRate: z.number(),
});

export const HIGH_SCORE_LEADERBOARD_ENTRY_SCHEMA = LEADERBOARD_ENTRY_BASE_SCHEMA.extend({
  highScore: z.number(),
  avgScore: z.number(),
  attempts: z.number(),
});

export const LOW_SCORE_LEADERBOARD_ENTRY_SCHEMA = LEADERBOARD_ENTRY_BASE_SCHEMA.extend({
  lowScore: z.number(),
  avgScore: z.number(),
  attempts: z.number(),
});

export const WIN_LOSS_LEADERBOARD_ENTRY_SCHEMA = LEADERBOARD_ENTRY_BASE_SCHEMA.extend({
  wins: z.number(),
  totalAttempts: z.number(),
  winRate: z.number(),
});

export const USER_STATS_COMPETITIVE_SCHEMA = z.object({
  totalMatches: z.number(),
  wins: z.number(),
  losses: z.number(),
  draws: z.number(),
  winRate: z.number(),
});

export const USER_STATS_HIGH_SCORE_SCHEMA = z.object({
  highScore: z.number().nullable(),
  avgScore: z.number().nullable(),
  attempts: z.number(),
});

export const USER_STATS_LOW_SCORE_SCHEMA = z.object({
  lowScore: z.number().nullable(),
  avgScore: z.number().nullable(),
  attempts: z.number(),
});

export const USER_STATS_WIN_LOSS_SCHEMA = z.object({
  wins: z.number(),
  losses: z.number(),
  totalAttempts: z.number(),
  winRate: z.number(),
});

export const MATCH_HISTORY_ENTRY_SCHEMA = z.object({
  matchId: z.number(),
  outcome: z.string(),
  score: z.number().nullable(),
  placement: z.number().nullable(),
  createdAt: z.date(),
});

export type GetLeaderboardInput = z.infer<typeof GET_LEADERBOARD_INPUT_SCHEMA>;
export type GetUserStatsInput = z.infer<typeof GET_USER_STATS_INPUT_SCHEMA>;
export type GetUserMatchHistoryInput = z.infer<typeof GET_USER_MATCH_HISTORY_INPUT_SCHEMA>;
export type GetUserRankInput = z.infer<typeof GET_USER_RANK_INPUT_SCHEMA>;
export type UserRank = z.infer<typeof USER_RANK_SCHEMA>;
export type CompetitiveLeaderboardEntry = z.infer<typeof COMPETITIVE_LEADERBOARD_ENTRY_SCHEMA>;
export type HighScoreLeaderboardEntry = z.infer<typeof HIGH_SCORE_LEADERBOARD_ENTRY_SCHEMA>;
export type LowScoreLeaderboardEntry = z.infer<typeof LOW_SCORE_LEADERBOARD_ENTRY_SCHEMA>;
export type WinLossLeaderboardEntry = z.infer<typeof WIN_LOSS_LEADERBOARD_ENTRY_SCHEMA>;
export type UserStatsCompetitive = z.infer<typeof USER_STATS_COMPETITIVE_SCHEMA>;
export type UserStatsHighScore = z.infer<typeof USER_STATS_HIGH_SCORE_SCHEMA>;
export type UserStatsLowScore = z.infer<typeof USER_STATS_LOW_SCORE_SCHEMA>;
export type UserStatsWinLoss = z.infer<typeof USER_STATS_WIN_LOSS_SCHEMA>;
export type MatchHistoryEntry = z.infer<typeof MATCH_HISTORY_ENTRY_SCHEMA>;
