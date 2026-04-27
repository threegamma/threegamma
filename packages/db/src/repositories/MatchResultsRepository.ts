import type { Kysely, Selectable } from "kysely";
import { sql } from "kysely";
import type { Database } from "../database";
import type { MatchResults } from "../types";

export interface CreateMatchResultData {
  matchId: number;
  gameId: number;
  userId: string | null;
  playerSlot: number;
  isBot: boolean;
  outcome: string;
  score: number | null;
  placement: number | null;
  metadata: Record<string, unknown> | null;
  gameTimerAccumulated?: number | null;
}

export class MatchResultsRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(data: CreateMatchResultData): Promise<Selectable<MatchResults>> {
    const result = await this.database
      .insertInto("matchResults")
      .values({
        matchId: data.matchId,
        gameId: data.gameId,
        userId: data.userId,
        playerSlot: data.playerSlot,
        isBot: data.isBot,
        outcome: data.outcome,
        score: data.score,
        placement: data.placement,
        metadata: data.metadata ? JSON.stringify(data.metadata) : null,
        gameTimerAccumulated: data.gameTimerAccumulated ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return result;
  }

  async findByMatchId(matchId: number): Promise<Selectable<MatchResults>[]> {
    return await this.database
      .selectFrom("matchResults")
      .selectAll()
      .where("matchId", "=", matchId)
      .orderBy("playerSlot", "asc")
      .execute();
  }

  async findByUserId(
    userId: string,
    gameId?: number,
    limit = 50,
  ): Promise<Selectable<MatchResults>[]> {
    let query = this.database
      .selectFrom("matchResults")
      .selectAll()
      .where("userId", "=", userId)
      .where("isBot", "=", false);

    if (gameId !== undefined) {
      query = query.where("gameId", "=", gameId);
    }

    return await query.orderBy("createdAt", "desc").limit(limit).execute();
  }

  async findByGameId(gameId: number, limit = 100): Promise<Selectable<MatchResults>[]> {
    return await this.database
      .selectFrom("matchResults")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("isBot", "=", false)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .execute();
  }

  async deleteByMatchId(matchId: number): Promise<void> {
    await this.database.deleteFrom("matchResults").where("matchId", "=", matchId).execute();
  }

  /**
   * Get win rate for a user on a specific game
   */
  async getUserWinRate(
    userId: string,
    gameId: number,
  ): Promise<{ wins: number; losses: number; winRate: number }> {
    const results = await this.database
      .selectFrom("matchResults")
      .select(({ fn }) => [
        fn.count("id").filterWhere("outcome", "=", "win").as("wins"),
        fn.count("id").filterWhere("outcome", "=", "loss").as("losses"),
        fn.count("id").as("total"),
      ])
      .where("userId", "=", userId)
      .where("gameId", "=", gameId)
      .where("isBot", "=", false)
      .where("outcome", "in", ["win", "loss"])
      .executeTakeFirst();

    if (!results) {
      return { wins: 0, losses: 0, winRate: 0 };
    }

    const wins = Number(results.wins);
    const losses = Number(results.losses);
    const total = wins + losses;
    const winRate = total > 0 ? wins / total : 0;

    return { wins, losses, winRate };
  }

  /**
   * Get high score for a user on a specific game
   */
  async getUserHighScore(
    userId: string,
    gameId: number,
  ): Promise<{ highScore: number | null; avgScore: number | null; attempts: number }> {
    const results = await this.database
      .selectFrom("matchResults")
      .select(({ fn }) => [
        fn.max("score").as("highScore"),
        fn.avg("score").as("avgScore"),
        fn.count("id").as("attempts"),
      ])
      .where("userId", "=", userId)
      .where("gameId", "=", gameId)
      .where("isBot", "=", false)
      .where("score", "is not", null)
      .executeTakeFirst();

    if (!results) {
      return { highScore: null, avgScore: null, attempts: 0 };
    }

    return {
      highScore: results.highScore ? Number(results.highScore) : null,
      avgScore: results.avgScore ? Number(results.avgScore) : null,
      attempts: Number(results.attempts),
    };
  }

  /**
   * Check if user has already played a match with specific parameters
   * Used for daily game eligibility checks
   */
  async hasMatchWithParameters(
    userId: string,
    gameId: number,
    parameters: Record<string, unknown>,
  ): Promise<boolean> {
    const result = await this.database
      .selectFrom("matchResults as mr")
      .innerJoin("matches as m", "m.id", "mr.matchId")
      .select("mr.id")
      .where("mr.userId", "=", userId)
      .where("mr.gameId", "=", gameId)
      .where("mr.isBot", "=", false)
      .where(sql<boolean>`m.game_parameters @> ${JSON.stringify(parameters)}::jsonb`)
      .executeTakeFirst();

    return !!result;
  }

  /**
   * Get daily game stats for a user (total played, current streak, longest streak)
   * Only counts matches with a targetDate in game_parameters
   */
  async getUserDailyStats(
    userId: string,
    gameId: number,
  ): Promise<{ totalPlayed: number; currentStreak: number; longestStreak: number }> {
    // Get all distinct targetDates for this user/game, ordered by date descending
    const results = await this.database
      .selectFrom("matchResults as mr")
      .innerJoin("matches as m", "m.id", "mr.matchId")
      .select(sql<string>`m.game_parameters->>'targetDate'`.as("targetDate"))
      .distinct()
      .where("mr.userId", "=", userId)
      .where("mr.gameId", "=", gameId)
      .where("mr.isBot", "=", false)
      .where(sql<boolean>`m.game_parameters->>'targetDate' IS NOT NULL`)
      .orderBy(sql`m.game_parameters->>'targetDate'`, "desc")
      .execute();

    const dates = results.map((r) => r.targetDate).filter(Boolean);
    const totalPlayed = dates.length;

    if (totalPlayed === 0) {
      return { totalPlayed: 0, currentStreak: 0, longestStreak: 0 };
    }

    const { currentStreak, longestStreak } = calculateStreaks(dates);

    return { totalPlayed, currentStreak, longestStreak };
  }
}

export function calculateStreaks(dates: string[]): {
  currentStreak: number;
  longestStreak: number;
} {
  if (dates.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const sortedDates = [...dates].sort();
  const dateParsed = sortedDates.map((d) => new Date(d));

  let longestStreak = 1;
  let currentRunLength = 1;

  for (let i = 1; i < dateParsed.length; i++) {
    const diffMs = dateParsed[i].getTime() - dateParsed[i - 1].getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    if (diffDays === 1) {
      currentRunLength++;
      longestStreak = Math.max(longestStreak, currentRunLength);
    } else {
      currentRunLength = 1;
    }
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().split("T")[0];
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().split("T")[0];

  const mostRecentDate = sortedDates[sortedDates.length - 1];
  if (mostRecentDate !== todayStr && mostRecentDate !== yesterdayStr) {
    return { currentStreak: 0, longestStreak };
  }

  let currentStreak = 1;
  for (let i = sortedDates.length - 2; i >= 0; i--) {
    const diffMs = new Date(sortedDates[i + 1]).getTime() - new Date(sortedDates[i]).getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    if (diffDays === 1) {
      currentStreak++;
    } else {
      break;
    }
  }

  return { currentStreak, longestStreak };
}
