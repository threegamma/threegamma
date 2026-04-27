import { logger } from "@fifth-door/logger";
import {
  COMPETITIVE_LEADERBOARD_ENTRY_SCHEMA,
  GET_LEADERBOARD_INPUT_SCHEMA,
  GET_USER_MATCH_HISTORY_INPUT_SCHEMA,
  GET_USER_RANK_INPUT_SCHEMA,
  GET_USER_STATS_INPUT_SCHEMA,
  HIGH_SCORE_LEADERBOARD_ENTRY_SCHEMA,
  type LeaderboardMode,
  LOW_SCORE_LEADERBOARD_ENTRY_SCHEMA,
  MATCH_HISTORY_ENTRY_SCHEMA,
  USER_RANK_SCHEMA,
  USER_STATS_COMPETITIVE_SCHEMA,
  USER_STATS_HIGH_SCORE_SCHEMA,
  USER_STATS_LOW_SCORE_SCHEMA,
  USER_STATS_WIN_LOSS_SCHEMA,
  WIN_LOSS_LEADERBOARD_ENTRY_SCHEMA,
} from "@fifth-door/schemas";
import type { S3Service } from "@fifth-door/utils";
import { z } from "zod";
import { protectedRouter } from "../context";

async function signLeaderboardAvatars<T extends { avatarUrl: string | null }>(
  entries: T[],
  s3Service: S3Service,
): Promise<T[]> {
  return await Promise.all(
    entries.map(async (entry) => ({
      ...entry,
      avatarUrl: await s3Service.signUrlIfS3(entry.avatarUrl),
    })),
  );
}

export const router = protectedRouter.router({
  leaderboard: protectedRouter.router({
    getLeaderboard: protectedRouter
      .input(GET_LEADERBOARD_INPUT_SCHEMA)
      .output(
        z.union([
          z.array(COMPETITIVE_LEADERBOARD_ENTRY_SCHEMA),
          z.array(HIGH_SCORE_LEADERBOARD_ENTRY_SCHEMA),
          z.array(LOW_SCORE_LEADERBOARD_ENTRY_SCHEMA),
          z.array(WIN_LOSS_LEADERBOARD_ENTRY_SCHEMA),
        ]),
      )
      .handler(async ({ input, context }) => {
        const { gameId, limit = 100, date, scope } = input;

        const game = await context.cradle.gameRepository.findById(gameId);

        logger.info("[getLeaderboard] Debug:", {
          gameId,
          date,
          scope,
          gameFound: !!game,
          gameSlug: game?.slug,
          dbLeaderboardMode: game?.manifest.leaderboardMode,
        });

        if (!game) {
          logger.error(`Game ${gameId} not found for leaderboard`);
          return [];
        }

        const leaderboardMode = game.manifest.leaderboardMode as LeaderboardMode;

        if (!leaderboardMode || leaderboardMode === "none") {
          logger.info("[getLeaderboard] No leaderboard mode, returning empty");
          return [];
        }

        let userIds: string[] | undefined;
        if (scope === "friends") {
          const friendIds = await context.cradle.friendshipRepository.getFriendUserIds(
            context.user.id,
          );
          userIds = [context.user.id, ...friendIds];
        }

        switch (leaderboardMode) {
          case "competitive": {
            const entries = await context.cradle.leaderboardRepository.getCompetitiveLeaderboard(
              gameId,
              limit,
              3,
              userIds,
            );
            return await signLeaderboardAvatars(entries, context.cradle.s3Service);
          }

          case "high_score": {
            const entries = await context.cradle.leaderboardRepository.getHighScoreLeaderboard(
              gameId,
              limit,
              date,
              userIds,
            );
            logger.info("[getLeaderboard] high_score entries:", {
              gameId,
              date,
              entriesCount: entries.length,
            });
            return await signLeaderboardAvatars(entries, context.cradle.s3Service);
          }

          case "low_score": {
            const entries = await context.cradle.leaderboardRepository.getLowScoreLeaderboard(
              gameId,
              limit,
              date,
              userIds,
            );
            return await signLeaderboardAvatars(entries, context.cradle.s3Service);
          }

          case "win_loss": {
            const entries = await context.cradle.leaderboardRepository.getWinLossLeaderboard(
              gameId,
              limit,
              3,
              userIds,
            );
            return await signLeaderboardAvatars(entries, context.cradle.s3Service);
          }

          default:
            logger.warn(`Unknown leaderboard mode: ${leaderboardMode}`);
            return [];
        }
      }),

    getUserStats: protectedRouter
      .input(GET_USER_STATS_INPUT_SCHEMA)
      .output(
        z.union([
          USER_STATS_COMPETITIVE_SCHEMA,
          USER_STATS_HIGH_SCORE_SCHEMA,
          USER_STATS_LOW_SCORE_SCHEMA,
          USER_STATS_WIN_LOSS_SCHEMA,
        ]),
      )
      .handler(async ({ input, context }) => {
        const { userId, gameId } = input;

        // Get game to determine leaderboard mode
        const game = await context.cradle.gameRepository.findById(gameId);

        if (!game) {
          logger.error(`Game ${gameId} not found for user stats`);
          return { totalMatches: 0, wins: 0, losses: 0, draws: 0, winRate: 0 };
        }

        const leaderboardMode = game.manifest.leaderboardMode as LeaderboardMode;

        // Handle games without leaderboard mode set (pre-backfill)
        if (!leaderboardMode || leaderboardMode === "none") {
          return { totalMatches: 0, wins: 0, losses: 0, draws: 0, winRate: 0 };
        }

        switch (leaderboardMode) {
          case "competitive":
            return await context.cradle.leaderboardRepository.getUserStatsCompetitive(
              userId,
              gameId,
            );

          case "high_score":
            return await context.cradle.leaderboardRepository.getUserStatsHighScore(userId, gameId);

          case "low_score":
            return await context.cradle.leaderboardRepository.getUserStatsLowScore(userId, gameId);

          case "win_loss":
            return await context.cradle.leaderboardRepository.getUserStatsWinLoss(userId, gameId);

          default:
            logger.warn(`Unknown leaderboard mode: ${leaderboardMode}`);
            return { totalMatches: 0, wins: 0, losses: 0, draws: 0, winRate: 0 };
        }
      }),

    getUserMatchHistory: protectedRouter
      .input(GET_USER_MATCH_HISTORY_INPUT_SCHEMA)
      .output(z.array(MATCH_HISTORY_ENTRY_SCHEMA))
      .handler(async ({ input, context }) => {
        const { userId, gameId, limit = 20 } = input;

        return await context.cradle.leaderboardRepository.getUserMatchHistory(
          userId,
          gameId,
          limit,
        );
      }),

    getUserRank: protectedRouter
      .input(GET_USER_RANK_INPUT_SCHEMA)
      .output(USER_RANK_SCHEMA)
      .handler(async ({ input, context }) => {
        const { userId, gameId, date } = input;

        const game = await context.cradle.gameRepository.findById(gameId);

        if (!game) {
          logger.error(`Game ${gameId} not found for user rank`);
          return { rank: null };
        }

        const leaderboardMode = game.manifest.leaderboardMode as LeaderboardMode;

        if (!leaderboardMode || leaderboardMode === "none") {
          return { rank: null };
        }

        let rank: number | null = null;

        switch (leaderboardMode) {
          case "competitive":
            rank = await context.cradle.leaderboardRepository.getUserRankCompetitive(
              userId,
              gameId,
            );
            break;

          case "high_score":
            rank = await context.cradle.leaderboardRepository.getUserRankHighScore(
              userId,
              gameId,
              date,
            );
            break;

          case "low_score":
            rank = await context.cradle.leaderboardRepository.getUserRankLowScore(
              userId,
              gameId,
              date,
            );
            break;

          case "win_loss":
            rank = await context.cradle.leaderboardRepository.getUserRankWinLoss(userId, gameId);
            break;

          default:
            logger.warn(`Unknown leaderboard mode: ${leaderboardMode}`);
            rank = null;
        }

        return { rank };
      }),
  }),
});
