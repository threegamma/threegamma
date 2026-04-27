import type { KyselyDatabase } from "@fifth-door/db";
import {
  calculateStreaks,
  type GameTagRepository,
  type UserAchievementRepository,
} from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import { sql } from "kysely";

export interface AchievementDefinition {
  slug: string;
  name: string;
  description: string;
  check: (ctx: AchievementContext) => Promise<boolean>;
}

export interface AchievementContext {
  userId: string;
  matchId: number;
  gameId: number;
  outcome: string;
  score: number | null;
  gameTimerAccumulated: number | null;
  isPuzzle: boolean;
  database: KyselyDatabase;
}

function isCompletedOutcome(outcome: string): boolean {
  return !["quit", "eliminated"].includes(outcome);
}

function userMatchResults(database: KyselyDatabase, userId: string) {
  return database
    .selectFrom("matchResults as mr")
    .innerJoin("matches as m", "m.id", "mr.matchId")
    .where("mr.userId", "=", userId)
    .where("mr.isBot", "=", false)
    .where("m.isStudio", "=", false);
}

export const ACHIEVEMENTS: AchievementDefinition[] = [
  {
    slug: "first-puzzle",
    name: "First Steps",
    description: "Complete your first puzzle",
    async check(ctx) {
      return ctx.isPuzzle && isCompletedOutcome(ctx.outcome);
    },
  },
  {
    slug: "speed-demon",
    name: "Speed Demon",
    description: "Complete a puzzle in under 10 seconds",
    async check(ctx) {
      return (
        ctx.isPuzzle &&
        isCompletedOutcome(ctx.outcome) &&
        ctx.gameTimerAccumulated !== null &&
        ctx.gameTimerAccumulated < 10
      );
    },
  },
  {
    slug: "flawless-run",
    name: "Flawless Run",
    description: "Win 3 puzzles in a row",
    async check(ctx) {
      if (!ctx.isPuzzle || ctx.outcome !== "win") return false;

      const recent = await userMatchResults(ctx.database, ctx.userId)
        .innerJoin("gameTags as gt", (join) =>
          join.onRef("gt.gameId", "=", "mr.gameId").on("gt.tag", "=", "puzzle"),
        )
        .select("mr.outcome")
        .orderBy("mr.createdAt", "desc")
        .limit(3)
        .execute();

      return recent.length === 3 && recent.every((r) => r.outcome === "win");
    },
  },
  {
    slug: "on-a-roll",
    name: "On a Roll",
    description: "Reach a 3-day puzzle streak",
    async check(ctx) {
      if (!ctx.isPuzzle) return false;

      const dates = await getPuzzlePlayDates(ctx.database, ctx.userId);
      const { currentStreak } = calculateStreaks(dates);
      return currentStreak >= 3;
    },
  },
  {
    slug: "high-roller",
    name: "High Roller",
    description: "Score over 1000 in a single game",
    async check(ctx) {
      return ctx.score !== null && ctx.score >= 1000;
    },
  },
  {
    slug: "explorer",
    name: "Explorer",
    description: "Play 5 different games",
    async check(ctx) {
      const result = await userMatchResults(ctx.database, ctx.userId)
        .select(({ fn }) => fn.count("mr.gameId").distinct().as("count"))
        .where("mr.outcome", "not in", ["quit", "eliminated"])
        .executeTakeFirst();

      return Number(result?.count ?? 0) >= 5;
    },
  },
  {
    slug: "dedicated",
    name: "Dedicated",
    description: "Complete 25 puzzles",
    async check(ctx) {
      if (!ctx.isPuzzle) return false;

      const result = await userMatchResults(ctx.database, ctx.userId)
        .innerJoin("gameTags as gt", (join) =>
          join.onRef("gt.gameId", "=", "mr.gameId").on("gt.tag", "=", "puzzle"),
        )
        .select(({ fn }) => fn.countAll().as("count"))
        .where("mr.outcome", "not in", ["quit", "eliminated"])
        .executeTakeFirst();

      return Number(result?.count ?? 0) >= 25;
    },
  },
  {
    slug: "perfect-week",
    name: "Perfect Week",
    description: "Maintain a 7-day puzzle streak",
    async check(ctx) {
      if (!ctx.isPuzzle) return false;

      const dates = await getPuzzlePlayDates(ctx.database, ctx.userId);
      const { currentStreak } = calculateStreaks(dates);
      return currentStreak >= 7;
    },
  },
  {
    slug: "century",
    name: "Century",
    description: "Complete 100 puzzles",
    async check(ctx) {
      if (!ctx.isPuzzle) return false;

      const result = await userMatchResults(ctx.database, ctx.userId)
        .innerJoin("gameTags as gt", (join) =>
          join.onRef("gt.gameId", "=", "mr.gameId").on("gt.tag", "=", "puzzle"),
        )
        .select(({ fn }) => fn.countAll().as("count"))
        .where("mr.outcome", "not in", ["quit", "eliminated"])
        .executeTakeFirst();

      return Number(result?.count ?? 0) >= 100;
    },
  },
];

async function getPuzzlePlayDates(database: KyselyDatabase, userId: string): Promise<string[]> {
  const results = await userMatchResults(database, userId)
    .innerJoin("gameTags as gt", (join) =>
      join.onRef("gt.gameId", "=", "mr.gameId").on("gt.tag", "=", "puzzle"),
    )
    .select(
      sql<string>`(m.completed_at AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York')::date::text`.as(
        "completedDate",
      ),
    )
    .distinct()
    .where("m.completedAt", "is not", null)
    .where("mr.outcome", "not in", ["quit", "eliminated"])
    .orderBy(sql`(m.completed_at AT TIME ZONE 'UTC' AT TIME ZONE 'America/New_York')::date`, "desc")
    .execute();

  return results.map((r) => r.completedDate).filter(Boolean);
}

interface EvaluateAchievementsParams {
  userId: string;
  matchId: number;
  gameId: number;
  outcome: string;
  score: number | null;
  gameTimerAccumulated: number | null;
  database: KyselyDatabase;
  userAchievementRepository: UserAchievementRepository;
  gameTagRepository: GameTagRepository;
}

export async function evaluateAchievements({
  userId,
  matchId,
  gameId,
  outcome,
  score,
  gameTimerAccumulated,
  database,
  userAchievementRepository,
  gameTagRepository,
}: EvaluateAchievementsParams): Promise<string[]> {
  const earnedSlugs = await userAchievementRepository.findSlugsForUser(userId);
  const unevaluated = ACHIEVEMENTS.filter((a) => !earnedSlugs.includes(a.slug));

  if (unevaluated.length === 0) return [];

  const tags = await gameTagRepository.getTagsForGame(gameId);
  const isPuzzle = tags.includes("puzzle");

  const ctx: AchievementContext = {
    userId,
    matchId,
    gameId,
    outcome,
    score,
    gameTimerAccumulated,
    isPuzzle,
    database,
  };

  const newlyEarned: string[] = [];

  for (const achievement of unevaluated) {
    try {
      const earned = await achievement.check(ctx);
      if (earned) {
        newlyEarned.push(achievement.slug);
      }
    } catch (err) {
      logger.error(`Achievement check failed for ${achievement.slug}`, { err, userId, matchId });
    }
  }

  if (newlyEarned.length > 0) {
    await userAchievementRepository.createMany(
      newlyEarned.map((slug) => ({ userId, achievementSlug: slug, matchId })),
    );
    logger.info(`Awarded achievements`, { userId, matchId, achievements: newlyEarned });
  }

  return newlyEarned;
}
