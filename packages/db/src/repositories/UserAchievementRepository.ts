import type { Kysely } from "kysely";
import type { Database } from "../database";

export interface UserAchievementRow {
  id: number;
  userId: string;
  achievementSlug: string;
  matchId: number | null;
  earnedAt: Date;
}

export interface CreateUserAchievementData {
  userId: string;
  achievementSlug: string;
  matchId: number | null;
}

export class UserAchievementRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async findByUserId(userId: string): Promise<UserAchievementRow[]> {
    return await this.database
      .selectFrom("userAchievements")
      .selectAll()
      .where("userId", "=", userId)
      .orderBy("earnedAt", "asc")
      .execute();
  }

  async findSlugsForUser(userId: string): Promise<string[]> {
    const rows = await this.database
      .selectFrom("userAchievements")
      .select("achievementSlug")
      .where("userId", "=", userId)
      .execute();
    return rows.map((r) => r.achievementSlug);
  }

  async create(data: CreateUserAchievementData): Promise<UserAchievementRow> {
    return await this.database
      .insertInto("userAchievements")
      .values({
        userId: data.userId,
        achievementSlug: data.achievementSlug,
        matchId: data.matchId,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async createMany(rows: CreateUserAchievementData[]): Promise<void> {
    if (rows.length === 0) return;
    await this.database
      .insertInto("userAchievements")
      .values(
        rows.map((r) => ({
          userId: r.userId,
          achievementSlug: r.achievementSlug,
          matchId: r.matchId,
        })),
      )
      .onConflict((oc) => oc.constraint("user_achievements_user_id_slug_unique").doNothing())
      .execute();
  }
}
