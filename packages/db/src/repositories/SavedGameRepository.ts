import type { Kysely } from "kysely";
import type { Database } from "../database";

export class SavedGameRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async save(userId: string, gameId: number) {
    await this.database
      .insertInto("savedGames")
      .values({ userId, gameId })
      .onConflict((oc) => oc.columns(["userId", "gameId"]).doNothing())
      .execute();
  }

  async unsave(userId: string, gameId: number) {
    await this.database
      .deleteFrom("savedGames")
      .where("userId", "=", userId)
      .where("gameId", "=", gameId)
      .execute();
  }

  async list(userId: string) {
    return await this.database
      .selectFrom("savedGames")
      .select(["gameId", "createdAt"])
      .where("userId", "=", userId)
      .orderBy("createdAt", "desc")
      .execute();
  }

  async areSaved(userId: string, gameIds: number[]) {
    if (gameIds.length === 0) return new Set<number>();

    const rows = await this.database
      .selectFrom("savedGames")
      .select("gameId")
      .where("userId", "=", userId)
      .where("gameId", "in", gameIds)
      .execute();

    return new Set(rows.map((r) => r.gameId));
  }
}
