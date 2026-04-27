import type { Kysely } from "kysely";
import type { Database } from "../database";

export class GameTagRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async getTagsForGame(gameId: number) {
    const rows = await this.database
      .selectFrom("gameTags")
      .select("tag")
      .where("gameId", "=", gameId)
      .execute();
    return rows.map((r) => r.tag);
  }

  async getTagsForGames(gameIds: number[]) {
    if (gameIds.length === 0) return new Map<number, string[]>();

    const rows = await this.database
      .selectFrom("gameTags")
      .select(["gameId", "tag"])
      .where("gameId", "in", gameIds)
      .execute();

    const map = new Map<number, string[]>();
    for (const row of rows) {
      const existing = map.get(row.gameId) ?? [];
      existing.push(row.tag);
      map.set(row.gameId, existing);
    }
    return map;
  }

  async addTag(gameId: number, tag: string) {
    await this.database
      .insertInto("gameTags")
      .values({ gameId, tag })
      .onConflict((oc) => oc.columns(["gameId", "tag"]).doNothing())
      .execute();
  }

  async removeTag(gameId: number, tag: string) {
    await this.database
      .deleteFrom("gameTags")
      .where("gameId", "=", gameId)
      .where("tag", "=", tag)
      .execute();
  }

  async findGameIdsByTag(tag: string) {
    const rows = await this.database
      .selectFrom("gameTags")
      .select("gameId")
      .where("tag", "=", tag)
      .execute();
    return rows.map((r) => r.gameId);
  }
}
