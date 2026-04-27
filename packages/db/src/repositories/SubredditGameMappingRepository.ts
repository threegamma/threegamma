import type { Kysely, Selectable } from "kysely";
import type { Database, KyselyDatabase } from "../database";
import type { SubredditGameMappings } from "../types";

export type SubredditMappingStatus = "pending" | "verified";

export interface SubredditGameMapping {
  id: number;
  subredditName: string;
  gameId: number;
  postName: string | null;
  metadata: Record<string, unknown> | null;
  status: SubredditMappingStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface SubredditGameMappingWithGame extends SubredditGameMapping {
  gameSlug: string;
  gameTitle: string;
}

interface CreateWithApiKeyParams {
  subredditName: string;
  gameId: number;
  apiKeyHash: string;
  postName?: string | null;
}

interface MappingByApiKeyResult {
  gameId: number;
  gameSlug: string;
  postName: string | null;
  subredditName: string;
  status: string;
}

export class SubredditGameMappingRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async findBySubredditName(subredditName: string): Promise<{
    gameId: number;
    gameSlug: string;
    postName: string | null;
    playStyle: "standard" | "daily";
    metadata: Record<string, unknown> | null;
  } | null> {
    const mapping = await this.database
      .selectFrom("subredditGameMappings")
      .innerJoin("games", "subredditGameMappings.gameId", "games.id")
      .select([
        "subredditGameMappings.gameId",
        "games.slug as gameSlug",
        "subredditGameMappings.postName",
        "subredditGameMappings.metadata",
        "games.manifest",
      ])
      .where("subredditGameMappings.subredditName", "=", subredditName.toLowerCase())
      .executeTakeFirst();

    if (!mapping) {
      return null;
    }

    const manifest = ((mapping as Record<string, unknown>).manifest ?? {}) as Record<
      string,
      unknown
    >;

    return {
      gameId: mapping.gameId,
      gameSlug: mapping.gameSlug,
      postName: mapping.postName,
      playStyle: (manifest.playStyle as "standard" | "daily") ?? "standard",
      metadata: (mapping.metadata as Record<string, unknown>) ?? null,
    };
  }

  async findByApiKeyHash(apiKeyHash: string): Promise<MappingByApiKeyResult | null> {
    const mapping = await this.database
      .selectFrom("subredditGameMappings")
      .innerJoin("games", "subredditGameMappings.gameId", "games.id")
      .select([
        "subredditGameMappings.gameId",
        "subredditGameMappings.subredditName",
        "subredditGameMappings.postName",
        "subredditGameMappings.status",
        "games.slug as gameSlug",
      ])
      .where("subredditGameMappings.apiKeyHash", "=", apiKeyHash)
      .executeTakeFirst();

    if (!mapping) {
      return null;
    }

    return {
      gameId: mapping.gameId,
      gameSlug: mapping.gameSlug,
      postName: mapping.postName,
      subredditName: mapping.subredditName,
      status: mapping.status,
    };
  }

  async findByGameId(gameId: number): Promise<SubredditGameMappingWithGame | null> {
    const mapping = await this.database
      .selectFrom("subredditGameMappings")
      .innerJoin("games", "subredditGameMappings.gameId", "games.id")
      .select([
        "subredditGameMappings.id",
        "subredditGameMappings.subredditName",
        "subredditGameMappings.gameId",
        "subredditGameMappings.postName",
        "subredditGameMappings.metadata",
        "subredditGameMappings.status",
        "subredditGameMappings.createdAt",
        "subredditGameMappings.updatedAt",
        "games.slug as gameSlug",
        "games.title as gameTitle",
      ])
      .where("subredditGameMappings.gameId", "=", gameId)
      .executeTakeFirst();

    if (!mapping) {
      return null;
    }

    return {
      id: mapping.id,
      subredditName: mapping.subredditName,
      gameId: mapping.gameId,
      postName: mapping.postName,
      metadata: (mapping.metadata as Record<string, unknown>) ?? null,
      status: mapping.status as SubredditMappingStatus,
      createdAt: mapping.createdAt,
      updatedAt: mapping.updatedAt,
      gameSlug: mapping.gameSlug,
      gameTitle: mapping.gameTitle,
    };
  }

  async create(
    data: { subredditName: string; gameId: number; postName?: string | null },
    txn: KyselyDatabase = this.database,
  ): Promise<SubredditGameMappingWithGame> {
    const inserted = await txn
      .insertInto("subredditGameMappings")
      .values({
        subredditName: data.subredditName.toLowerCase(),
        gameId: data.gameId,
        postName: data.postName ?? null,
        status: "verified",
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    const game = await txn
      .selectFrom("games")
      .select(["slug", "title"])
      .where("id", "=", inserted.gameId)
      .executeTakeFirstOrThrow();

    return {
      id: inserted.id,
      subredditName: inserted.subredditName,
      gameId: inserted.gameId,
      postName: inserted.postName,
      metadata: (inserted.metadata as Record<string, unknown>) ?? null,
      status: inserted.status as SubredditMappingStatus,
      createdAt: inserted.createdAt,
      updatedAt: inserted.updatedAt,
      gameSlug: game.slug,
      gameTitle: game.title,
    };
  }

  async createWithApiKey(
    data: CreateWithApiKeyParams,
    txn: KyselyDatabase = this.database,
  ): Promise<SubredditGameMappingWithGame> {
    const inserted = await txn
      .insertInto("subredditGameMappings")
      .values({
        subredditName: data.subredditName.toLowerCase(),
        gameId: data.gameId,
        postName: data.postName ?? null,
        apiKeyHash: data.apiKeyHash,
        status: "pending",
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    const game = await txn
      .selectFrom("games")
      .select(["slug", "title"])
      .where("id", "=", inserted.gameId)
      .executeTakeFirstOrThrow();

    return {
      id: inserted.id,
      subredditName: inserted.subredditName,
      gameId: inserted.gameId,
      postName: inserted.postName,
      metadata: (inserted.metadata as Record<string, unknown>) ?? null,
      status: inserted.status as SubredditMappingStatus,
      createdAt: inserted.createdAt,
      updatedAt: inserted.updatedAt,
      gameSlug: game.slug,
      gameTitle: game.title,
    };
  }

  async updateStatus(
    id: number,
    status: SubredditMappingStatus,
    txn: KyselyDatabase = this.database,
  ): Promise<void> {
    await txn
      .updateTable("subredditGameMappings")
      .set({ status, updatedAt: new Date() })
      .where("id", "=", id)
      .execute();
  }

  async markVerifiedByApiKeyHash(
    apiKeyHash: string,
    txn: KyselyDatabase = this.database,
  ): Promise<void> {
    await txn
      .updateTable("subredditGameMappings")
      .set({ status: "verified", updatedAt: new Date() })
      .where("apiKeyHash", "=", apiKeyHash)
      .where("status", "=", "pending")
      .execute();
  }

  async findAll(): Promise<SubredditGameMappingWithGame[]> {
    const mappings = await this.database
      .selectFrom("subredditGameMappings")
      .innerJoin("games", "subredditGameMappings.gameId", "games.id")
      .select([
        "subredditGameMappings.id",
        "subredditGameMappings.subredditName",
        "subredditGameMappings.gameId",
        "subredditGameMappings.postName",
        "subredditGameMappings.metadata",
        "subredditGameMappings.status",
        "subredditGameMappings.createdAt",
        "subredditGameMappings.updatedAt",
        "games.slug as gameSlug",
        "games.title as gameTitle",
      ])
      .orderBy("subredditGameMappings.subredditName", "asc")
      .execute();

    return mappings.map((m) => ({
      id: m.id,
      subredditName: m.subredditName,
      gameId: m.gameId,
      postName: m.postName,
      metadata: (m.metadata as Record<string, unknown>) ?? null,
      status: m.status as SubredditMappingStatus,
      createdAt: m.createdAt,
      updatedAt: m.updatedAt,
      gameSlug: m.gameSlug,
      gameTitle: m.gameTitle,
    }));
  }

  async update(
    id: number,
    data: Partial<
      Pick<Selectable<SubredditGameMappings>, "gameId" | "postName"> & {
        metadata: Record<string, unknown> | null;
      }
    >,
    txn: KyselyDatabase = this.database,
  ): Promise<SubredditGameMappingWithGame | null> {
    const updateData: Record<string, unknown> = {
      updatedAt: new Date(),
    };

    if (data.gameId !== undefined) {
      updateData.gameId = data.gameId;
    }
    if (data.postName !== undefined) {
      updateData.postName = data.postName;
    }
    if (data.metadata !== undefined) {
      updateData.metadata = data.metadata ? JSON.stringify(data.metadata) : null;
    }

    const updated = await txn
      .updateTable("subredditGameMappings")
      .set(updateData)
      .where("id", "=", id)
      .returningAll()
      .executeTakeFirst();

    if (!updated) {
      return null;
    }

    const game = await txn
      .selectFrom("games")
      .select(["slug", "title"])
      .where("id", "=", updated.gameId)
      .executeTakeFirst();

    if (!game) {
      return null;
    }

    return {
      id: updated.id,
      subredditName: updated.subredditName,
      gameId: updated.gameId,
      postName: updated.postName,
      metadata: (updated.metadata as Record<string, unknown>) ?? null,
      status: updated.status as SubredditMappingStatus,
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
      gameSlug: game.slug,
      gameTitle: game.title,
    };
  }

  async delete(id: number, txn: KyselyDatabase = this.database): Promise<void> {
    await txn.deleteFrom("subredditGameMappings").where("id", "=", id).execute();
  }

  async deleteByGameId(gameId: number, txn: KyselyDatabase = this.database): Promise<void> {
    await txn.deleteFrom("subredditGameMappings").where("gameId", "=", gameId).execute();
  }
}
