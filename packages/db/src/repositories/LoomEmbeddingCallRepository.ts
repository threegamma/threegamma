import type { Kysely } from "kysely";
import type { Database } from "../database";

export interface CreateLoomEmbeddingCallData {
  matchId: number;
  gameId: number;
  operation: string;
  query: string;
  candidates: unknown[];
  result?: unknown;
  latencyMs?: number | null;
  success: boolean;
  error?: string | null;
}

export class LoomEmbeddingCallRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async create(data: CreateLoomEmbeddingCallData) {
    return await this.database
      .insertInto("loomEmbeddingCalls")
      .values({
        matchId: data.matchId,
        gameId: data.gameId,
        operation: data.operation,
        query: data.query,
        candidates: JSON.stringify(data.candidates),
        result: data.result != null ? JSON.stringify(data.result) : null,
        latencyMs: data.latencyMs ?? null,
        success: data.success,
        error: data.error ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findByMatchId(matchId: number) {
    return await this.database
      .selectFrom("loomEmbeddingCalls")
      .selectAll()
      .where("matchId", "=", matchId)
      .orderBy("createdAt", "asc")
      .execute();
  }

  async findByGameId(gameId: number, limit = 100) {
    return await this.database
      .selectFrom("loomEmbeddingCalls")
      .selectAll()
      .where("gameId", "=", gameId)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .execute();
  }
}
