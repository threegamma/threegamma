import type { Kysely } from "kysely";
import { sql } from "kysely";
import type { Database } from "../database";

export interface LeaderboardEntry {
  userId: string;
  username: string | null;
  avatarUrl: string | null;
  rank: number;
  bestTime: number | null;
}

export interface CompetitiveLeaderboardEntry extends LeaderboardEntry {
  wins: number;
  losses: number;
  totalMatches: number;
  winRate: number;
}

export interface HighScoreLeaderboardEntry extends LeaderboardEntry {
  highScore: number;
  avgScore: number;
  attempts: number;
}

export interface LowScoreLeaderboardEntry extends LeaderboardEntry {
  lowScore: number;
  avgScore: number;
  attempts: number;
}

export interface WinLossLeaderboardEntry extends LeaderboardEntry {
  wins: number;
  totalAttempts: number;
  winRate: number;
}

export interface UserStatsCompetitive {
  totalMatches: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
}

export interface UserStatsHighScore {
  highScore: number | null;
  avgScore: number | null;
  attempts: number;
}

export interface UserStatsLowScore {
  lowScore: number | null;
  avgScore: number | null;
  attempts: number;
}

export interface UserStatsWinLoss {
  wins: number;
  losses: number;
  totalAttempts: number;
  winRate: number;
}

export class LeaderboardRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  /**
   * Filter for leaderboard queries that excludes reddit users who haven't opted in.
   * Non-reddit users are always included.
   * Reddit users must have settings.showInLeaderboard = true to be included.
   */
  private get leaderboardOptInFilter() {
    return sql<boolean>`(
      "user".auth_provider != 'reddit' 
      OR ("user".settings->>'showInLeaderboard')::boolean = true
    )`;
  }

  async getCompetitiveLeaderboard(
    gameId: number,
    limit = 100,
    minMatches = 3,
    userIds?: string[],
  ): Promise<CompetitiveLeaderboardEntry[]> {
    let query = this.database
      .selectFrom("matchResults")
      .innerJoin("user", "matchResults.userId", "user.id")
      .select(({ fn }) => [
        "user.id as userId",
        "user.username",
        "user.avatarUrl",
        fn.count("matchResults.id").filterWhere("matchResults.outcome", "=", "win").as("wins"),
        fn.count("matchResults.id").filterWhere("matchResults.outcome", "=", "loss").as("losses"),
        fn.count("matchResults.id").as("totalMatches"),
        fn.min("matchResults.gameTimerAccumulated").as("bestTime"),
      ])
      .where("matchResults.gameId", "=", gameId)
      .where("matchResults.isBot", "=", false)
      .where("matchResults.outcome", "in", ["win", "loss", "draw"])
      .where(this.leaderboardOptInFilter)
      .groupBy(["user.id", "user.username", "user.avatarUrl"])
      .having(({ fn }) => fn.count("matchResults.id"), ">=", minMatches)
      .orderBy(
        sql`(COUNT(*) FILTER (WHERE match_results.outcome = 'win')::float / NULLIF(COUNT(*) FILTER (WHERE match_results.outcome IN ('win', 'loss')), 0))`,
        "desc",
      )
      .orderBy(sql`COUNT(*) FILTER (WHERE match_results.outcome = 'win')`, "desc")
      .orderBy(sql`MIN(match_results.game_timer_accumulated) ASC NULLS LAST`)
      .limit(limit);

    if (userIds) {
      query = query.where("matchResults.userId", "in", userIds);
    }

    const results = await query.execute();

    return results.map((row, index) => {
      const wins = Number(row.wins);
      const losses = Number(row.losses);
      const totalMatches = Number(row.totalMatches);
      const competitiveMatches = wins + losses;
      const winRate = competitiveMatches > 0 ? wins / competitiveMatches : 0;

      return {
        userId: row.userId,
        username: row.username,
        avatarUrl: row.avatarUrl,
        wins,
        losses,
        totalMatches,
        winRate,
        bestTime: row.bestTime ? Number(row.bestTime) : null,
        rank: index + 1,
      };
    });
  }

  async getHighScoreLeaderboard(
    gameId: number,
    limit = 100,
    date?: string,
    userIds?: string[],
  ): Promise<HighScoreLeaderboardEntry[]> {
    let query = this.database
      .selectFrom("matchResults")
      .innerJoin("user", "matchResults.userId", "user.id");

    if (date) {
      query = query
        .innerJoin("matches", "matchResults.matchId", "matches.id")
        .where(sql<boolean>`matches.game_parameters->>'targetDate' = ${date}`);
    }

    let finalQuery = query
      .select(({ fn }) => [
        "user.id as userId",
        "user.username",
        "user.avatarUrl",
        fn.max("matchResults.score").as("highScore"),
        fn.avg("matchResults.score").as("avgScore"),
        fn.count("matchResults.id").as("attempts"),
        fn.min("matchResults.gameTimerAccumulated").as("bestTime"),
      ])
      .where("matchResults.gameId", "=", gameId)
      .where("matchResults.isBot", "=", false)
      .where("matchResults.score", "is not", null)
      .where(this.leaderboardOptInFilter)
      .groupBy(["user.id", "user.username", "user.avatarUrl"])
      .orderBy("highScore", "desc")
      .orderBy(sql`MIN(match_results.game_timer_accumulated) ASC NULLS LAST`)
      .limit(limit);

    if (userIds) {
      finalQuery = finalQuery.where("matchResults.userId", "in", userIds);
    }

    const results = await finalQuery.execute();

    return results.map((row, index) => ({
      userId: row.userId,
      username: row.username,
      avatarUrl: row.avatarUrl,
      highScore: Number(row.highScore),
      avgScore: row.avgScore ? Number(row.avgScore) : 0,
      attempts: Number(row.attempts),
      bestTime: row.bestTime ? Number(row.bestTime) : null,
      rank: index + 1,
    }));
  }

  async getLowScoreLeaderboard(
    gameId: number,
    limit = 100,
    date?: string,
    userIds?: string[],
  ): Promise<LowScoreLeaderboardEntry[]> {
    let query = this.database
      .selectFrom("matchResults")
      .innerJoin("user", "matchResults.userId", "user.id");

    if (date) {
      query = query
        .innerJoin("matches", "matchResults.matchId", "matches.id")
        .where(sql<boolean>`matches.game_parameters->>'targetDate' = ${date}`);
    }

    let finalQuery = query
      .select(({ fn }) => [
        "user.id as userId",
        "user.username",
        "user.avatarUrl",
        fn.min("matchResults.score").as("lowScore"),
        fn.avg("matchResults.score").as("avgScore"),
        fn.count("matchResults.id").as("attempts"),
        fn.min("matchResults.gameTimerAccumulated").as("bestTime"),
      ])
      .where("matchResults.gameId", "=", gameId)
      .where("matchResults.isBot", "=", false)
      .where("matchResults.score", "is not", null)
      .where(this.leaderboardOptInFilter)
      .groupBy(["user.id", "user.username", "user.avatarUrl"])
      .orderBy("lowScore", "asc")
      .orderBy(sql`MIN(match_results.game_timer_accumulated) ASC NULLS LAST`)
      .limit(limit);

    if (userIds) {
      finalQuery = finalQuery.where("matchResults.userId", "in", userIds);
    }

    const results = await finalQuery.execute();

    return results.map((row, index) => ({
      userId: row.userId,
      username: row.username,
      avatarUrl: row.avatarUrl,
      lowScore: Number(row.lowScore),
      avgScore: row.avgScore ? Number(row.avgScore) : 0,
      attempts: Number(row.attempts),
      bestTime: row.bestTime ? Number(row.bestTime) : null,
      rank: index + 1,
    }));
  }

  async getWinLossLeaderboard(
    gameId: number,
    limit = 100,
    minAttempts = 3,
    userIds?: string[],
  ): Promise<WinLossLeaderboardEntry[]> {
    let query = this.database
      .selectFrom("matchResults")
      .innerJoin("user", "matchResults.userId", "user.id")
      .select(({ fn }) => [
        "user.id as userId",
        "user.username",
        "user.avatarUrl",
        fn.count("matchResults.id").filterWhere("matchResults.outcome", "=", "win").as("wins"),
        fn.count("matchResults.id").as("totalAttempts"),
        fn.min("matchResults.gameTimerAccumulated").as("bestTime"),
      ])
      .where("matchResults.gameId", "=", gameId)
      .where("matchResults.isBot", "=", false)
      .where("matchResults.outcome", "in", ["win", "loss"])
      .where(this.leaderboardOptInFilter)
      .groupBy(["user.id", "user.username", "user.avatarUrl"])
      .having(({ fn }) => fn.count("matchResults.id"), ">=", minAttempts)
      .orderBy(
        sql`(COUNT(*) FILTER (WHERE match_results.outcome = 'win')::float / COUNT(*))`,
        "desc",
      )
      .orderBy(sql`COUNT(*) FILTER (WHERE match_results.outcome = 'win')`, "desc")
      .orderBy(sql`MIN(match_results.game_timer_accumulated) ASC NULLS LAST`)
      .limit(limit);

    if (userIds) {
      query = query.where("matchResults.userId", "in", userIds);
    }

    const results = await query.execute();

    return results.map((row, index) => {
      const wins = Number(row.wins);
      const totalAttempts = Number(row.totalAttempts);
      const winRate = totalAttempts > 0 ? wins / totalAttempts : 0;

      return {
        userId: row.userId,
        username: row.username,
        avatarUrl: row.avatarUrl,
        wins,
        totalAttempts,
        winRate,
        bestTime: row.bestTime ? Number(row.bestTime) : null,
        rank: index + 1,
      };
    });
  }

  async getUserStatsCompetitive(userId: string, gameId: number): Promise<UserStatsCompetitive> {
    const result = await this.database
      .selectFrom("matchResults")
      .select(({ fn }) => [
        fn.count("id").filterWhere("outcome", "=", "win").as("wins"),
        fn.count("id").filterWhere("outcome", "=", "loss").as("losses"),
        fn.count("id").filterWhere("outcome", "=", "draw").as("draws"),
        fn.count("id").as("totalMatches"),
      ])
      .where("userId", "=", userId)
      .where("gameId", "=", gameId)
      .where("isBot", "=", false)
      .where("outcome", "in", ["win", "loss", "draw"])
      .executeTakeFirst();

    if (!result) {
      return { totalMatches: 0, wins: 0, losses: 0, draws: 0, winRate: 0 };
    }

    const wins = Number(result.wins);
    const losses = Number(result.losses);
    const draws = Number(result.draws);
    const totalMatches = Number(result.totalMatches);
    const competitiveMatches = wins + losses;
    const winRate = competitiveMatches > 0 ? wins / competitiveMatches : 0;

    return { totalMatches, wins, losses, draws, winRate };
  }

  async getUserStatsHighScore(userId: string, gameId: number): Promise<UserStatsHighScore> {
    const result = await this.database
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

    if (!result) {
      return { highScore: null, avgScore: null, attempts: 0 };
    }

    return {
      highScore: result.highScore ? Number(result.highScore) : null,
      avgScore: result.avgScore ? Number(result.avgScore) : null,
      attempts: Number(result.attempts),
    };
  }

  async getUserStatsLowScore(userId: string, gameId: number): Promise<UserStatsLowScore> {
    const result = await this.database
      .selectFrom("matchResults")
      .select(({ fn }) => [
        fn.min("score").as("lowScore"),
        fn.avg("score").as("avgScore"),
        fn.count("id").as("attempts"),
      ])
      .where("userId", "=", userId)
      .where("gameId", "=", gameId)
      .where("isBot", "=", false)
      .where("score", "is not", null)
      .executeTakeFirst();

    if (!result) {
      return { lowScore: null, avgScore: null, attempts: 0 };
    }

    return {
      lowScore: result.lowScore ? Number(result.lowScore) : null,
      avgScore: result.avgScore ? Number(result.avgScore) : null,
      attempts: Number(result.attempts),
    };
  }

  async getUserStatsWinLoss(userId: string, gameId: number): Promise<UserStatsWinLoss> {
    const result = await this.database
      .selectFrom("matchResults")
      .select(({ fn }) => [
        fn.count("id").filterWhere("outcome", "=", "win").as("wins"),
        fn.count("id").filterWhere("outcome", "=", "loss").as("losses"),
        fn.count("id").as("totalAttempts"),
      ])
      .where("userId", "=", userId)
      .where("gameId", "=", gameId)
      .where("isBot", "=", false)
      .where("outcome", "in", ["win", "loss"])
      .executeTakeFirst();

    if (!result) {
      return { wins: 0, losses: 0, totalAttempts: 0, winRate: 0 };
    }

    const wins = Number(result.wins);
    const losses = Number(result.losses);
    const totalAttempts = Number(result.totalAttempts);
    const winRate = totalAttempts > 0 ? wins / totalAttempts : 0;

    return { wins, losses, totalAttempts, winRate };
  }

  async getUserMatchHistory(
    userId: string,
    gameId: number,
    limit = 20,
  ): Promise<
    Array<{
      matchId: number;
      outcome: string;
      score: number | null;
      placement: number | null;
      createdAt: Date;
    }>
  > {
    const results = await this.database
      .selectFrom("matchResults")
      .select(["matchId", "outcome", "score", "placement", "createdAt"])
      .where("userId", "=", userId)
      .where("gameId", "=", gameId)
      .where("isBot", "=", false)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .execute();

    return results.map((row) => ({
      matchId: row.matchId,
      outcome: row.outcome,
      score: row.score ? Number(row.score) : null,
      placement: row.placement,
      createdAt: row.createdAt,
    }));
  }

  async getUserRankCompetitive(
    userId: string,
    gameId: number,
    minMatches = 3,
  ): Promise<number | null> {
    const result = await this.database
      .selectFrom(
        this.database
          .selectFrom(
            this.database
              .selectFrom("matchResults")
              .select(({ fn }) => [
                "userId",
                fn.count("id").filterWhere("outcome", "=", "win").as("wins"),
                fn.count("id").filterWhere("outcome", "=", "loss").as("losses"),
                fn.count("id").as("totalMatches"),
              ])
              .where("gameId", "=", gameId)
              .where("isBot", "=", false)
              .where("outcome", "in", ["win", "loss", "draw"])
              .groupBy("userId")
              .having(({ fn }) => fn.count("id"), ">=", minMatches)
              .as("stats"),
          )
          .select([
            "userId",
            sql<number>`ROW_NUMBER() OVER (
              ORDER BY 
                (wins::float / NULLIF(wins + losses, 0)) DESC NULLS LAST,
                wins DESC
            )`.as("rank"),
          ])
          .as("ranked"),
      )
      .selectAll()
      .where("userId", "=", userId)
      .executeTakeFirst();

    if (!result) {
      return null;
    }

    return Number(result.rank);
  }

  async getUserRankHighScore(
    userId: string,
    gameId: number,
    date?: string,
  ): Promise<number | null> {
    let query = this.database.selectFrom("matchResults");

    // If date is provided, join to matches and filter by targetDate
    if (date) {
      query = query
        .innerJoin("matches", "matchResults.matchId", "matches.id")
        .where(sql<boolean>`matches.game_parameters->>'targetDate' = ${date}`);
    }

    const result = await this.database
      .selectFrom(
        this.database
          .selectFrom(
            query
              .select(({ fn }) => [
                "matchResults.userId",
                fn.max("matchResults.score").as("highScore"),
                fn.min("matchResults.gameTimerAccumulated").as("bestTime"),
              ])
              .where("matchResults.gameId", "=", gameId)
              .where("matchResults.isBot", "=", false)
              .where("matchResults.score", "is not", null)
              .groupBy("matchResults.userId")
              .as("stats"),
          )
          .select([
            "userId",
            sql<number>`ROW_NUMBER() OVER (ORDER BY high_score DESC, best_time ASC NULLS LAST)`.as(
              "rank",
            ),
          ])
          .as("ranked"),
      )
      .selectAll()
      .where("userId", "=", userId)
      .executeTakeFirst();

    if (!result) {
      return null;
    }

    return Number(result.rank);
  }

  async getUserRankLowScore(userId: string, gameId: number, date?: string): Promise<number | null> {
    let query = this.database.selectFrom("matchResults");

    // If date is provided, join to matches and filter by targetDate
    if (date) {
      query = query
        .innerJoin("matches", "matchResults.matchId", "matches.id")
        .where(sql<boolean>`matches.game_parameters->>'targetDate' = ${date}`);
    }

    const result = await this.database
      .selectFrom(
        this.database
          .selectFrom(
            query
              .select(({ fn }) => [
                "matchResults.userId",
                fn.min("matchResults.score").as("lowScore"),
                fn.min("matchResults.gameTimerAccumulated").as("bestTime"),
              ])
              .where("matchResults.gameId", "=", gameId)
              .where("matchResults.isBot", "=", false)
              .where("matchResults.score", "is not", null)
              .groupBy("matchResults.userId")
              .as("stats"),
          )
          .select([
            "userId",
            sql<number>`ROW_NUMBER() OVER (ORDER BY low_score ASC, best_time ASC NULLS LAST)`.as(
              "rank",
            ),
          ])
          .as("ranked"),
      )
      .selectAll()
      .where("userId", "=", userId)
      .executeTakeFirst();

    if (!result) {
      return null;
    }

    return Number(result.rank);
  }

  async getUserRankWinLoss(
    userId: string,
    gameId: number,
    minAttempts = 3,
  ): Promise<number | null> {
    const result = await this.database
      .selectFrom(
        this.database
          .selectFrom(
            this.database
              .selectFrom("matchResults")
              .select(({ fn }) => [
                "userId",
                fn.count("id").filterWhere("outcome", "=", "win").as("wins"),
                fn.count("id").as("totalAttempts"),
              ])
              .where("gameId", "=", gameId)
              .where("isBot", "=", false)
              .where("outcome", "in", ["win", "loss"])
              .groupBy("userId")
              .having(({ fn }) => fn.count("id"), ">=", minAttempts)
              .as("stats"),
          )
          .select([
            "userId",
            sql<number>`ROW_NUMBER() OVER (
              ORDER BY 
                (wins::float / NULLIF(total_attempts, 0)) DESC NULLS LAST,
                wins DESC
            )`.as("rank"),
          ])
          .as("ranked"),
      )
      .selectAll()
      .where("userId", "=", userId)
      .executeTakeFirst();

    if (!result) {
      return null;
    }

    return Number(result.rank);
  }
}
