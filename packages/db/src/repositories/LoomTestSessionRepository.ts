import type { Kysely, Selectable } from "kysely";
import type { Database } from "../database";
import type { Json, LoomTestSessions } from "../types";

export type LoomTestSession = Selectable<LoomTestSessions>;

export class LoomTestSessionRepository {
  constructor(private database: Kysely<Database>) {}

  async getBySessionId(sessionId: number): Promise<LoomTestSession | undefined> {
    return await this.database
      .selectFrom("loomTestSessions")
      .selectAll()
      .where("sessionId", "=", sessionId)
      .executeTakeFirst();
  }

  async upsert(sessionId: number, snapshot: Record<string, unknown>): Promise<void> {
    const existing = await this.getBySessionId(sessionId);

    if (existing) {
      await this.database
        .updateTable("loomTestSessions")
        .set({
          snapshot: snapshot as Json,
          updatedAt: new Date(),
        })
        .where("sessionId", "=", sessionId)
        .execute();
      return;
    }

    await this.database
      .insertInto("loomTestSessions")
      .values({
        sessionId,
        snapshot: snapshot as Json,
      })
      .execute();
  }

  async deleteBySessionId(sessionId: number): Promise<void> {
    await this.database.deleteFrom("loomTestSessions").where("sessionId", "=", sessionId).execute();
  }
}
