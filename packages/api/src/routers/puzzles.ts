import type { GameManifestDb } from "@fifth-door/schemas";
import {
  PUZZLE_FEED_INPUT_SCHEMA,
  PUZZLE_FEED_OUTPUT_SCHEMA,
  PUZZLE_PREVIOUS_DAYS_INPUT_SCHEMA,
  PUZZLE_PREVIOUS_DAYS_OUTPUT_SCHEMA,
} from "@fifth-door/schemas";
import { getDailyGameTargetDate } from "@fifth-door/utils";
import { baseRouter, protectedRouter } from "../context";
import { withSignedUrls } from "./game";

export const puzzlesRouter = baseRouter.router({
  feed: baseRouter
    .input(PUZZLE_FEED_INPUT_SCHEMA)
    .output(PUZZLE_FEED_OUTPUT_SCHEMA)
    .handler(async ({ input, context }) => {
      const { cursor, limit, cadence, search } = input;
      const userId = context.user?.id;
      const { puzzleFeedRepository, gameTagRepository, savedGameRepository, s3Service } =
        context.cradle;

      const { games, nextCursor } = await puzzleFeedRepository.getFeed({
        cursor,
        limit,
        cadence,
        search,
      });

      const gameIds = games.map((g) => g.id);
      const [tagsMap, savedSet] = await Promise.all([
        gameTagRepository.getTagsForGames(gameIds),
        userId ? savedGameRepository.areSaved(userId, gameIds) : Promise.resolve(new Set<number>()),
      ]);

      const items = await Promise.all(
        games.map(async (game) => {
          const manifest = game.manifest as GameManifestDb;
          const signed = await withSignedUrls(
            { coverImageUrl: game.coverImageUrl, ownerAvatarUrl: game.ownerAvatarUrl },
            s3Service,
          );

          return {
            id: game.id,
            slug: game.slug,
            title: game.title,
            subtitle: game.subtitle,
            coverImageUrl: signed.coverImageUrl,
            chromeColor: game.chromeColor,
            minPlayers: manifest.minPlayers,
            maxPlayers: manifest.maxPlayers,
            estimatedDurationMinutes: game.estimatedDurationMinutes,
            ownerUsername: game.ownerUsername,
            ownerAvatarUrl: signed.ownerAvatarUrl,
            playStyle: manifest.playStyle ?? "standard",
            leaderboardMode: manifest.leaderboardMode ?? null,
            tags: tagsMap.get(game.id) ?? [],
            isSaved: savedSet.has(game.id),
            isCompleted: false,
            lastScore: null,
          };
        }),
      );

      return { items, nextCursor };
    }),

  previousDays: protectedRouter
    .input(PUZZLE_PREVIOUS_DAYS_INPUT_SCHEMA)
    .output(PUZZLE_PREVIOUS_DAYS_OUTPUT_SCHEMA)
    .handler(async ({ input, context }) => {
      const { gameId, limit } = input;
      const userId = context.user.id;
      const { loomGameContentRepository, matchRepository } = context.cradle;

      const today = getDailyGameTargetDate();
      const [allDates, statusByDate] = await Promise.all([
        loomGameContentRepository.getDistinctDateKeys(gameId),
        matchRepository.getPlayedDatesForUser(userId, gameId),
      ]);

      const previousDates = allDates.filter((d) => d < today).slice(0, limit);
      const days = previousDates.map((date) => ({
        date,
        status: statusByDate.get(date) ?? ("unplayed" as const),
      }));

      return { days };
    }),
});
