import type { Kysely } from "kysely";
import type { Database } from "../database";

export interface VoteRow {
  id: number;
  gameId: number;
  key: string;
  playerId: string;
  optionId: string;
  matchId: number | null;
  createdAt: Date;
}

export interface CreateVoteData {
  gameId: number;
  key: string;
  playerId: string;
  optionId: string;
  matchId?: number;
}

/**
 * Repository for the votes table.
 * Provides voting functionality for games with polling mechanics.
 *
 * Schema:
 * - game_id: foreign key to games table
 * - key: identifier for the voting context (e.g., content key, poll ID)
 * - player_id: the player casting the vote
 * - option_id: the option they voted for
 *
 * Unique constraint on (game_id, key, player_id) ensures one vote per player per key.
 */
export class VotingRepository {
  constructor(private database: Kysely<Database>) {}

  /**
   * Cast or update a vote. Uses upsert to handle re-voting.
   */
  async vote(data: CreateVoteData): Promise<VoteRow> {
    const row = await this.database
      .insertInto("votes")
      .values({
        gameId: data.gameId,
        key: data.key,
        playerId: data.playerId,
        optionId: data.optionId,
        matchId: data.matchId ?? null,
      })
      .onConflict((oc) =>
        oc.columns(["gameId", "key", "playerId"]).doUpdateSet({
          optionId: data.optionId,
          matchId: data.matchId ?? null,
        }),
      )
      .returningAll()
      .executeTakeFirstOrThrow();

    return this.toRow(row);
  }

  /**
   * Get a player's vote for a specific key.
   */
  async getVote(gameId: number, key: string, playerId: string): Promise<VoteRow | null> {
    const row = await this.database
      .selectFrom("votes")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("key", "=", key)
      .where("playerId", "=", playerId)
      .executeTakeFirst();

    return row ? this.toRow(row) : null;
  }

  /**
   * Get vote tallies for a key, grouped by option.
   */
  async tally(gameId: number, key: string, matchId?: number): Promise<Record<string, number>> {
    let query = this.database
      .selectFrom("votes")
      .select(["optionId"])
      .select((eb) => eb.fn.count<number>("id").as("count"))
      .where("gameId", "=", gameId)
      .where("key", "=", key);

    if (matchId !== undefined) {
      query = query.where("matchId", "=", matchId);
    }

    const rows = await query.groupBy("optionId").execute();

    const result: Record<string, number> = {};
    for (const row of rows) {
      result[row.optionId] = Number(row.count);
    }
    return result;
  }

  /**
   * Get all votes for a key.
   */
  async listVotes(gameId: number, key: string): Promise<VoteRow[]> {
    const rows = await this.database
      .selectFrom("votes")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("key", "=", key)
      .orderBy("createdAt", "asc")
      .execute();

    return rows.map((r) => this.toRow(r));
  }

  /**
   * Delete all votes for a key.
   */
  async deleteVotes(gameId: number, key: string): Promise<number> {
    const result = await this.database
      .deleteFrom("votes")
      .where("gameId", "=", gameId)
      .where("key", "=", key)
      .executeTakeFirst();

    return Number(result.numDeletedRows ?? 0n);
  }

  private toRow(row: {
    id: number;
    gameId: number;
    key: string;
    playerId: string;
    optionId: string;
    matchId: number | null;
    createdAt: Date;
  }): VoteRow {
    return {
      id: row.id,
      gameId: row.gameId,
      key: row.key,
      playerId: row.playerId,
      optionId: row.optionId,
      matchId: row.matchId,
      createdAt: row.createdAt,
    };
  }
}
