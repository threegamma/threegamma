import type { Kysely } from "kysely";
import type { Database } from "../database";

export class GameReportRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(data: {
    reporterUserId: string;
    gameId: number | null;
    matchId: number | null;
    reason: string;
  }) {
    return await this.database
      .insertInto("gameReports")
      .values({
        reporterUserId: data.reporterUserId,
        gameId: data.gameId,
        matchId: data.matchId,
        reason: data.reason,
      })
      .returning(["id"])
      .executeTakeFirstOrThrow();
  }
}
