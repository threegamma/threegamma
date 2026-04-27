import { type Kysely, type Selectable, sql } from "kysely";
import { z } from "zod";
import type { Database } from "../database";
import type { MatchLogs } from "../types";

export interface MatchLogMessage {
  text: string;
  visibleTo?: string[];
  visibleExcept?: string[];
}

const newMatchLogSchema = z.object({
  matchId: z.number(),
  text: z.string(),
  visibleTo: z
    .array(z.string())
    .optional()
    .transform((v) => v ?? null),
  visibleExcept: z
    .array(z.string())
    .optional()
    .transform((v) => v ?? null),
});

export type MatchLogEntry = Selectable<MatchLogs>;
export type NewMatchLogInput = z.input<typeof newMatchLogSchema>;
export type NewMatchLog = z.output<typeof newMatchLogSchema>;

export class MatchLogRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(log: NewMatchLogInput): Promise<void> {
    const values = newMatchLogSchema.parse(log);
    const query = this.database.insertInto("matchLogs").values(values);

    try {
      await query.execute();
    } catch (error) {
      console.error("[MatchLogRepository] ❌ Insert failed:", error);
      throw error;
    }
  }

  async createBatch(logs: NewMatchLogInput[]): Promise<void> {
    if (logs.length === 0) return;

    const values = logs.map((log) => newMatchLogSchema.parse(log));
    await this.database.insertInto("matchLogs").values(values).execute();
  }

  async getForPlayer(
    matchId: number,
    playerId: string,
    offset = 0,
    limit = 50,
  ): Promise<MatchLogEntry[]> {
    // Query logic:
    // Include logs where:
    // - visibleTo is NULL (public message) OR playerId is in visibleTo array
    // AND exclude logs where:
    // - playerId is in visibleExcept array

    const logs = await this.database
      .selectFrom("matchLogs")
      .select(["id", "matchId", "text", "visibleTo", "visibleExcept", "createdAt"])
      .where("matchId", "=", matchId)
      .where((eb) =>
        eb.or([eb("visibleTo", "is", null), eb(sql`${playerId} = ANY(visible_to)`, "=", true)]),
      )
      .where((eb) =>
        eb.or([
          eb("visibleExcept", "is", null),
          eb(sql`NOT (${playerId} = ANY(visible_except))`, "=", true),
        ]),
      )
      .orderBy("createdAt", "desc")
      .offset(offset)
      .limit(limit)
      .execute();

    return logs;
  }

  async getAllForMatch(matchId: number): Promise<MatchLogEntry[]> {
    const logs = await this.database
      .selectFrom("matchLogs")
      .select(["id", "matchId", "text", "visibleTo", "visibleExcept", "createdAt"])
      .where("matchId", "=", matchId)
      .orderBy("createdAt", "desc")
      .execute();

    return logs;
  }

  async deleteForMatch(matchId: number): Promise<void> {
    await this.database.deleteFrom("matchLogs").where("matchId", "=", matchId).execute();
  }
}
