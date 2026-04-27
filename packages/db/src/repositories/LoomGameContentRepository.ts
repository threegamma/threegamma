import type { Kysely } from "kysely";
import type { Database } from "../database";

/**
 * Content row as stored in the database
 */
export interface LoomGameContentRow {
  id: number;
  gameId: number;
  contentType: string;
  key: string | null;
  playerId: string | null;
  content: unknown;
  createdAt: Date;
}

/**
 * Data for creating/upserting game content (no player scope)
 */
export interface CreateLoomGameContentData {
  gameId: number;
  contentType: string;
  key?: string | null;
  content: unknown;
  /** When true, also writes to seeded_content as the restore point for reset */
  isSeeded?: boolean;
}

/**
 * Data for creating/upserting player content
 */
export interface CreatePlayerContentData {
  gameId: number;
  playerId: string;
  contentType: string;
  key?: string | null;
  content: unknown;
}

/**
 * Repository for loom_game_content table.
 * Provides document-store style access to game content.
 *
 * Schema:
 * - game_id: foreign key to games table
 * - content_type: the content category (matches manifest declaration)
 * - key: optional instance identifier (date, season, level, etc.)
 * - content: JSONB document
 */
export class LoomGameContentRepository {
  constructor(private database: Kysely<Database>) {}

  /**
   * Get distinct date-formatted keys (YYYY-MM-DD) for a game's content.
   * Useful for discovering which dates have content for daily games.
   */
  async getDistinctDateKeys(gameId: number): Promise<string[]> {
    const rows = await this.database
      .selectFrom("loomGameContent")
      .select("key")
      .where("gameId", "=", gameId)
      .where("playerId", "is", null)
      .where("key", "is not", null)
      .distinctOn("key")
      .orderBy("key")
      .execute();

    return rows
      .map((r) => r.key!)
      .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k))
      .sort()
      .reverse();
  }

  // ===========================================================================
  // Game Content Methods (player_id IS NULL)
  // ===========================================================================

  /**
   * Get game content by type (for singleton content with no key)
   */
  async get(gameId: number, contentType: string): Promise<LoomGameContentRow | undefined> {
    const row = await this.database
      .selectFrom("loomGameContent")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("contentType", "=", contentType)
      .where("key", "is", null)
      .where("playerId", "is", null)
      .executeTakeFirst();

    return row ? this.toRow(row) : undefined;
  }

  /**
   * Get game content by type and key
   */
  async getByKey(
    gameId: number,
    contentType: string,
    key: string,
  ): Promise<LoomGameContentRow | undefined> {
    const row = await this.database
      .selectFrom("loomGameContent")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("contentType", "=", contentType)
      .where("key", "=", key)
      .where("playerId", "is", null)
      .executeTakeFirst();

    return row ? this.toRow(row) : undefined;
  }

  /**
   * Get content by ID
   */
  async getById(id: number): Promise<LoomGameContentRow | undefined> {
    const row = await this.database
      .selectFrom("loomGameContent")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();

    return row ? this.toRow(row) : undefined;
  }

  /**
   * List all game content (not player content)
   */
  async listAll(gameId: number): Promise<LoomGameContentRow[]> {
    const rows = await this.database
      .selectFrom("loomGameContent")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("playerId", "is", null)
      .orderBy("contentType", "asc")
      .orderBy("key", "asc")
      .execute();

    return rows.map((r) => this.toRow(r));
  }

  /**
   * List all game content of a specific type
   */
  async listByType(gameId: number, contentType: string): Promise<LoomGameContentRow[]> {
    const rows = await this.database
      .selectFrom("loomGameContent")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("contentType", "=", contentType)
      .where("playerId", "is", null)
      .orderBy("key", "asc")
      .execute();

    return rows.map((r) => this.toRow(r));
  }

  /**
   * Create new game content
   */
  async create(data: CreateLoomGameContentData): Promise<LoomGameContentRow> {
    const jsonContent = JSON.stringify(data.content);
    const row = await this.database
      .insertInto("loomGameContent")
      .values({
        gameId: data.gameId,
        contentType: data.contentType,
        key: data.key ?? null,
        playerId: null,
        content: jsonContent,
        seededContent: data.isSeeded ? jsonContent : null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return this.toRow(row);
  }

  /**
   * Upsert game content - insert or update based on (gameId, contentType, key)
   */
  async upsert(data: CreateLoomGameContentData): Promise<LoomGameContentRow> {
    const existing = data.key
      ? await this.getByKey(data.gameId, data.contentType, data.key)
      : await this.get(data.gameId, data.contentType);

    if (existing) {
      const jsonContent = JSON.stringify(data.content);
      const updateData: Record<string, unknown> = { content: jsonContent };
      if (data.isSeeded) {
        updateData.seededContent = jsonContent;
      }

      const row = await this.database
        .updateTable("loomGameContent")
        .set(updateData)
        .where("id", "=", existing.id)
        .returningAll()
        .executeTakeFirstOrThrow();

      return this.toRow(row);
    }

    return this.create(data);
  }

  /**
   * Bulk upsert game content - insert or update multiple items
   * More efficient than calling upsert() multiple times
   * All items must have the same gameId
   */
  async bulkUpsert(items: CreateLoomGameContentData[]): Promise<LoomGameContentRow[]> {
    if (items.length === 0) {
      return [];
    }

    // Validate all items have the same gameId
    const gameId = items[0].gameId;
    const invalidItem = items.find((item) => item.gameId !== gameId);
    if (invalidItem) {
      throw new Error(
        `All items must have the same gameId. Expected ${gameId}, found ${invalidItem.gameId}`,
      );
    }

    const results: LoomGameContentRow[] = [];

    // Group items by whether they have a key or not
    const itemsWithKey = items.filter((item) => item.key != null);
    const itemsWithoutKey = items.filter((item) => item.key == null);

    // For items with keys, we can batch lookup existing records
    if (itemsWithKey.length > 0) {
      const existingRows = await this.database
        .selectFrom("loomGameContent")
        .selectAll()
        .where("gameId", "=", gameId)
        .where("playerId", "is", null)
        .execute();

      // Create a lookup map: contentType:key -> existing row
      const existingMap = new Map<string, (typeof existingRows)[0]>();
      for (const row of existingRows) {
        const lookupKey = `${row.contentType}:${row.key ?? ""}`;
        existingMap.set(lookupKey, row);
      }

      // Process each item
      for (const item of itemsWithKey) {
        const lookupKey = `${item.contentType}:${item.key ?? ""}`;
        const existing = existingMap.get(lookupKey);

        if (existing) {
          const jsonContent = JSON.stringify(item.content);
          const updateData: Record<string, unknown> = { content: jsonContent };
          if (item.isSeeded) {
            updateData.seededContent = jsonContent;
          }

          const row = await this.database
            .updateTable("loomGameContent")
            .set(updateData)
            .where("id", "=", existing.id)
            .returningAll()
            .executeTakeFirstOrThrow();
          results.push(this.toRow(row));
        } else {
          const jsonContent = JSON.stringify(item.content);
          const row = await this.database
            .insertInto("loomGameContent")
            .values({
              gameId: item.gameId,
              contentType: item.contentType,
              key: item.key ?? null,
              playerId: null,
              content: jsonContent,
              seededContent: item.isSeeded ? jsonContent : null,
            })
            .returningAll()
            .executeTakeFirstOrThrow();
          results.push(this.toRow(row));
        }
      }
    }

    // For items without keys (singleton content), process individually
    for (const item of itemsWithoutKey) {
      const row = await this.upsert(item);
      results.push(row);
    }

    return results;
  }

  /**
   * Update content by ID
   */
  async updateContent(
    id: number,
    content: unknown,
    options?: { isSeeded?: boolean },
  ): Promise<LoomGameContentRow> {
    const jsonContent = JSON.stringify(content);
    const updateData: Record<string, unknown> = { content: jsonContent };
    if (options?.isSeeded) {
      updateData.seededContent = jsonContent;
    }

    const row = await this.database
      .updateTable("loomGameContent")
      .set(updateData)
      .where("id", "=", id)
      .returningAll()
      .executeTakeFirstOrThrow();

    return this.toRow(row);
  }

  // ===========================================================================
  // Player Content Methods (player_id IS NOT NULL)
  // ===========================================================================

  /**
   * Get player content by type (for singleton content with no key)
   */
  async getPlayerContent(
    gameId: number,
    playerId: string,
    contentType: string,
    key?: string,
  ): Promise<LoomGameContentRow | undefined> {
    let query = this.database
      .selectFrom("loomGameContent")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("playerId", "=", playerId)
      .where("contentType", "=", contentType);

    if (key) {
      query = query.where("key", "=", key);
    } else {
      query = query.where("key", "is", null);
    }

    const row = await query.executeTakeFirst();
    return row ? this.toRow(row) : undefined;
  }

  /**
   * List all player content across all players for a game
   */
  async listAllPlayerContent(gameId: number): Promise<LoomGameContentRow[]> {
    const rows = await this.database
      .selectFrom("loomGameContent")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("playerId", "is not", null)
      .orderBy("playerId", "asc")
      .orderBy("contentType", "asc")
      .orderBy("key", "asc")
      .execute();

    return rows.map((r) => this.toRow(r));
  }

  /**
   * List all player content for a game
   */
  async listPlayerContent(
    gameId: number,
    playerId: string,
    contentType?: string,
  ): Promise<LoomGameContentRow[]> {
    let query = this.database
      .selectFrom("loomGameContent")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("playerId", "=", playerId);

    if (contentType) {
      query = query.where("contentType", "=", contentType);
    }

    const rows = await query.orderBy("contentType", "asc").orderBy("key", "asc").execute();

    return rows.map((r) => this.toRow(r));
  }

  /**
   * Upsert player content
   */
  async upsertPlayerContent(data: CreatePlayerContentData): Promise<LoomGameContentRow> {
    const existing = await this.getPlayerContent(
      data.gameId,
      data.playerId,
      data.contentType,
      data.key ?? undefined,
    );

    if (existing) {
      const row = await this.database
        .updateTable("loomGameContent")
        .set({
          content: JSON.stringify(data.content),
        })
        .where("id", "=", existing.id)
        .returningAll()
        .executeTakeFirstOrThrow();

      return this.toRow(row);
    }

    const row = await this.database
      .insertInto("loomGameContent")
      .values({
        gameId: data.gameId,
        contentType: data.contentType,
        key: data.key ?? null,
        playerId: data.playerId,
        content: JSON.stringify(data.content),
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return this.toRow(row);
  }

  /**
   * Delete player content
   */
  async deletePlayerContent(
    gameId: number,
    playerId: string,
    contentType: string,
    key?: string,
  ): Promise<boolean> {
    let query = this.database
      .deleteFrom("loomGameContent")
      .where("gameId", "=", gameId)
      .where("playerId", "=", playerId)
      .where("contentType", "=", contentType);

    if (key) {
      query = query.where("key", "=", key);
    } else {
      query = query.where("key", "is", null);
    }

    const result = await query.executeTakeFirst();
    return (result.numDeletedRows ?? 0n) > 0n;
  }

  /**
   * Delete content by ID
   */
  async delete(id: number): Promise<boolean> {
    const result = await this.database
      .deleteFrom("loomGameContent")
      .where("id", "=", id)
      .executeTakeFirst();

    return (result.numDeletedRows ?? 0n) > 0n;
  }

  /**
   * Reset play data for a game: restore seeded content to original values
   * and delete all runtime-only content (game + player).
   */
  async resetPlayData(gameId: number): Promise<{ restored: number; deleted: number }> {
    const restoreResult = await this.database
      .updateTable("loomGameContent")
      .set((eb) => ({ content: eb.ref("seededContent") }))
      .where("gameId", "=", gameId)
      .where("seededContent", "is not", null)
      .executeTakeFirst();

    const deleteResult = await this.database
      .deleteFrom("loomGameContent")
      .where("gameId", "=", gameId)
      .where("seededContent", "is", null)
      .executeTakeFirst();

    return {
      restored: Number(restoreResult?.numUpdatedRows ?? 0n),
      deleted: Number(deleteResult.numDeletedRows ?? 0n),
    };
  }

  /**
   * Delete all content for a game
   */
  async deleteAllForGame(gameId: number): Promise<number> {
    const result = await this.database
      .deleteFrom("loomGameContent")
      .where("gameId", "=", gameId)
      .executeTakeFirst();

    return Number(result.numDeletedRows ?? 0n);
  }

  private toRow(row: {
    id: number;
    gameId: number;
    contentType: string;
    key: string | null;
    playerId: string | null;
    content: unknown;
    createdAt: Date;
  }): LoomGameContentRow {
    return {
      id: row.id,
      gameId: row.gameId,
      contentType: row.contentType,
      key: row.key,
      playerId: row.playerId,
      content: row.content,
      createdAt: row.createdAt,
    };
  }
}
