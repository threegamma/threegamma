import type { Kysely } from "kysely";
import type { Database } from "../database";

export interface CreateLoomLlmCallData {
  matchId: number;
  gameId: number;
  playerId?: number | null;
  callId: string;
  tier: string;
  prompt: string;
  response?: unknown;
  latencyMs?: number | null;
  success: boolean;
  error?: string | null;
  context?: Record<string, unknown> | null;
}

export class LoomLlmCallRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(data: CreateLoomLlmCallData) {
    return await this.database
      .insertInto("loomLlmCalls")
      .values({
        matchId: data.matchId,
        gameId: data.gameId,
        playerId: data.playerId ?? null,
        callId: data.callId,
        tier: data.tier,
        prompt: data.prompt,
        response: data.response != null ? JSON.stringify(data.response) : null,
        latencyMs: data.latencyMs ?? null,
        success: data.success,
        error: data.error ?? null,
        context: data.context != null ? JSON.stringify(data.context) : null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findByMatchId(matchId: number) {
    return await this.database
      .selectFrom("loomLlmCalls")
      .selectAll()
      .where("matchId", "=", matchId)
      .orderBy("createdAt", "asc")
      .execute();
  }

  async findByGameId(gameId: number, limit = 100) {
    return await this.database
      .selectFrom("loomLlmCalls")
      .selectAll()
      .where("gameId", "=", gameId)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .execute();
  }

  async findByCallId(matchId: number, callId: string) {
    return await this.database
      .selectFrom("loomLlmCalls")
      .selectAll()
      .where("matchId", "=", matchId)
      .where("callId", "=", callId)
      .orderBy("createdAt", "desc")
      .execute();
  }
}
