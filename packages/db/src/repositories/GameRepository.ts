import type { GameStatus, StartScreenConfig } from "@fifth-door/schemas";
import type { Kysely } from "kysely";
import { sql } from "kysely";
import type { Database, KyselyDatabase } from "../database";

/** Placeholder title for games that haven't been named yet */
export const UNTITLED_GAME_TITLE = "_untitled";

/** Owner ID for system-owned games (canonical examples, seeded games) */
export const SYSTEM_OWNER_ID = "system";

type GameBuildStatus = "queued" | "running" | "succeeded" | "failed" | "canceled";

/**
 * Computed game status derived from truth columns.
 * Priority: published > building > built > unbuilt
 * "built" is determined by the existence of an active loom version with files.
 */
const GAME_STATUS_CASE_SQL = sql<GameStatus>`(
  CASE
    WHEN games.published_game_version_id IS NOT NULL THEN 'published'
    WHEN games.current_build_id IS NOT NULL THEN 'building'
    WHEN EXISTS (
      SELECT 1 FROM game_versions gv
      WHERE gv.game_id = games.id
        AND gv.engine = 'loom'
        AND gv.is_active = true
        AND gv.files IS NOT NULL
        AND jsonb_typeof(gv.files) = 'object'
        AND gv.files <> '{}'::jsonb
    ) THEN 'built'
    ELSE 'unbuilt'
  END
)`;

export interface GameMetadataUpdate {
  title?: string;
  subtitle?: string;
  coverImageUrl?: string;
  chromeColor?: string | null;
  styleReferenceUrl?: string | null;
  estimatedDurationMinutes?: number | null;
  remixable?: boolean;
  manifest?: Record<string, unknown>;
  startScreenConfig?: StartScreenConfig;
}

export class GameRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async findAll() {
    return await this.database
      .selectFrom("games")
      .leftJoin("user", "games.ownerUserId", "user.id")
      .select([
        "games.id",
        "games.slug",
        "games.title",
        "games.subtitle",
        "games.coverImageUrl",
        "games.chromeColor",
        "games.remixable",
        "games.manifest",
        "games.estimatedDurationMinutes",
        "games.ownerUserId",
        GAME_STATUS_CASE_SQL.as("status"),
        "games.createdAt",
        "games.updatedAt",
        "games.publishedGameVersionId",
        "games.rulebook",
        "user.username as ownerUsername",
        "user.avatarUrl as ownerAvatarUrl",
      ])
      .where("games.evaluation", "=", false)
      .where((eb) =>
        eb.exists(
          eb
            .selectFrom("gameVersions")
            .select(sql`1`.as("one"))
            .whereRef("gameVersions.gameId", "=", "games.id")
            .where("gameVersions.engine", "=", "loom"),
        ),
      )
      .orderBy("games.title")
      .execute();
  }

  async findAllForAdmin(options?: {
    search?: string;
    limit?: number;
    offset?: number;
    includeSystemOwned?: boolean;
  }) {
    const { search, limit = 200, offset = 0, includeSystemOwned = false } = options || {};

    let query = this.database
      .selectFrom("games")
      .leftJoin("user", "games.ownerUserId", "user.id")
      .leftJoin("conversations as builderSession", (join) =>
        join
          .onRef("builderSession.gameId", "=", "games.id")
          .on("builderSession.type", "=", "builder"),
      )
      .select([
        "games.id",
        "games.slug",
        "games.title",
        "games.subtitle",
        "games.coverImageUrl",
        "games.chromeColor",
        "games.remixable",
        "games.manifest",
        "games.estimatedDurationMinutes",
        "games.ownerUserId",
        GAME_STATUS_CASE_SQL.as("status"),
        "games.createdAt",
        "games.updatedAt",
        "games.publishedGameVersionId",
        "games.rulebook",
        "user.username as ownerUsername",
        "user.avatarUrl as ownerAvatarUrl",
        "builderSession.publicId as builderSessionId",
      ])
      .where("games.evaluation", "=", false)
      .$if(!includeSystemOwned, (qb) => qb.where("games.ownerUserId", "!=", SYSTEM_OWNER_ID))
      .where((eb) =>
        eb.exists(
          eb
            .selectFrom("gameVersions")
            .select(sql`1`.as("one"))
            .whereRef("gameVersions.gameId", "=", "games.id")
            .where("gameVersions.engine", "=", "loom"),
        ),
      );

    if (search) {
      const searchTerm = `%${search.toLowerCase()}%`;
      query = query.where((eb) =>
        eb.or([eb("games.title", "ilike", searchTerm), eb("games.subtitle", "ilike", searchTerm)]),
      );
    }

    return await query.orderBy("games.updatedAt", "desc").limit(limit).offset(offset).execute();
  }

  async findBySlug(slug: string) {
    return await this.database
      .selectFrom("games")
      .leftJoin("user", "games.ownerUserId", "user.id")
      .leftJoin("gameVersions as publishedGv", (join) =>
        join.onRef("publishedGv.id", "=", "games.publishedGameVersionId"),
      )
      .leftJoin("gameVersions as redditGv", (join) =>
        join.onRef("redditGv.id", "=", "games.redditPublishedGameVersionId"),
      )
      .leftJoin(
        (eb) =>
          eb
            .selectFrom("gameVersions")
            .select(["gameId", "version as activeVersionNumber"])
            .where("isActive", "=", true)
            .distinctOn("gameId")
            .orderBy("gameId")
            .orderBy("version", "desc")
            .as("activeGv"),
        (join) => join.onRef("activeGv.gameId", "=", "games.id"),
      )
      .select([
        "games.id",
        "games.slug",
        "games.title",
        "games.subtitle",
        "games.coverImageUrl",
        "games.chromeColor",
        "games.remixable",
        "games.remixedFromGameId",
        "games.manifest",
        "games.estimatedDurationMinutes",
        "games.ownerUserId",
        "games.styleReferenceUrl",
        GAME_STATUS_CASE_SQL.as("status"),
        "games.createdAt",
        "games.updatedAt",
        "games.publishedGameVersionId",
        "games.redditPublishedGameVersionId",
        "games.sentForRedditPublishing",
        "games.rulebook",
        "games.persistenceTables",
        "games.startScreenConfig",
        "publishedGv.rulebook as publishedVersionRulebook",
        "publishedGv.version as publishedVersionNumber",
        "redditGv.version as redditPublishedVersionNumber",
        "activeGv.activeVersionNumber",
        "user.username as ownerUsername",
        "user.avatarUrl as ownerAvatarUrl",
      ])
      .where("games.slug", "=", slug)
      .executeTakeFirst();
  }

  async findById(id: number) {
    return await this.database
      .selectFrom("games")
      .leftJoin("user", "games.ownerUserId", "user.id")
      .select([
        "games.id",
        "games.slug",
        "games.title",
        "games.subtitle",
        "games.coverImageUrl",
        "games.chromeColor",
        "games.styleReferenceUrl",
        "games.remixable",
        "games.remixedFromGameId",
        "games.manifest",
        "games.estimatedDurationMinutes",
        "games.ownerUserId",
        GAME_STATUS_CASE_SQL.as("status"),
        "games.createdAt",
        "games.updatedAt",
        "games.publishedGameVersionId",
        "games.redditPublishedGameVersionId",
        "games.sentForRedditPublishing",
        "games.rulebook",
        "games.persistenceTables",
        "games.startScreenConfig",
        "user.username as ownerUsername",
        "user.avatarUrl as ownerAvatarUrl",
      ])
      .where("games.id", "=", id)
      .executeTakeFirst();
  }

  async findByIds(ids: number[]) {
    if (ids.length === 0) return [];

    return await this.database
      .selectFrom("games")
      .leftJoin("user", "games.ownerUserId", "user.id")
      .leftJoin("games as remixedFromGame", "games.remixedFromGameId", "remixedFromGame.id")
      .select([
        "games.id",
        "games.slug",
        "games.title",
        "games.subtitle",
        "games.coverImageUrl",
        "games.chromeColor",
        "games.remixable",
        "games.remixedFromGameId",
        "games.manifest",
        "games.estimatedDurationMinutes",
        "games.ownerUserId",
        GAME_STATUS_CASE_SQL.as("status"),
        "games.createdAt",
        "games.updatedAt",
        "games.publishedGameVersionId",
        "games.rulebook",
        "user.username as ownerUsername",
        "user.avatarUrl as ownerAvatarUrl",
        "remixedFromGame.title as remixedFromGameTitle",
      ])
      .where("games.id", "in", ids)
      .execute();
  }

  async create(data: {
    slug: string;
    title: string;
    subtitle?: string;
    rulebook: string;
    ownerUserId: string;
    manifest: Record<string, unknown>;
    evaluation?: boolean;
    remixedFromGameId?: number | null;
  }) {
    const { manifest, ...rest } = data;
    return await this.database
      .insertInto("games")
      .values({
        ...rest,
        manifest: JSON.stringify(manifest),
      })
      .returning([
        "id",
        "slug",
        "title",
        "subtitle",
        "manifest",
        "ownerUserId",
        "createdAt",
        "updatedAt",
        "publishedGameVersionId",
        "rulebook",
      ])
      .executeTakeFirstOrThrow();
  }

  async delete(id: number) {
    return await this.database.deleteFrom("games").where("id", "=", id).executeTakeFirst();
  }

  async clearPublishedGameVersion(id: number) {
    return await this.database
      .updateTable("games")
      .set({ publishedGameVersionId: null })
      .where("id", "=", id)
      .executeTakeFirst();
  }

  async updateGameMetadata(gameId: number, data: GameMetadataUpdate) {
    const { manifest, startScreenConfig, ...rest } = data;
    return await this.database
      .updateTable("games")
      .set({
        ...rest,
        manifest: manifest ? JSON.stringify(manifest) : undefined,
        startScreenConfig: startScreenConfig ? JSON.stringify(startScreenConfig) : undefined,
        updatedAt: new Date(),
      })
      .where("id", "=", gameId)
      .execute();
  }

  async updatePublishedGameVersionId(gameId: number, publishedGameVersionId: number | null) {
    return await this.database
      .updateTable("games")
      .set({
        publishedGameVersionId,
        updatedAt: new Date(),
      })
      .where("id", "=", gameId)
      .execute();
  }

  async findPublished(options?: { search?: string; limit?: number; offset?: number }) {
    const { search, limit = 20, offset = 0 } = options || {};

    let query = this.database
      .selectFrom("games")
      .leftJoin("user", "games.ownerUserId", "user.id")
      .leftJoin("games as remixedFromGame", "games.remixedFromGameId", "remixedFromGame.id")
      .innerJoin("gameVersions as publishedGv", (join) =>
        join.onRef("publishedGv.id", "=", "games.publishedGameVersionId"),
      )
      .select([
        "games.id",
        "games.slug",
        "games.title",
        "games.subtitle",
        "games.coverImageUrl",
        "games.chromeColor",
        "games.remixable",
        "games.remixedFromGameId",
        "games.manifest",
        "games.estimatedDurationMinutes",
        "games.ownerUserId",
        GAME_STATUS_CASE_SQL.as("status"),
        "games.createdAt",
        "games.updatedAt",
        "games.publishedGameVersionId",
        "games.rulebook",
        "user.username as ownerUsername",
        "user.avatarUrl as ownerAvatarUrl",
        "remixedFromGame.title as remixedFromGameTitle",
      ])
      .where("games.evaluation", "=", false)
      .where("games.publishedGameVersionId", "is not", null)
      .where("publishedGv.engine", "=", "loom");

    // Add search filter if provided
    if (search) {
      const searchTerm = `%${search.toLowerCase()}%`;
      query = query.where((eb) =>
        eb.or([eb("games.title", "ilike", searchTerm), eb("games.subtitle", "ilike", searchTerm)]),
      );
    }

    return await query.orderBy("games.createdAt", "desc").limit(limit).offset(offset).execute();
  }

  async findByOwnerId(
    ownerUserId: string,
    options?: {
      search?: string;
      limit?: number;
      offset?: number;
      status?: GameStatus;
    },
  ) {
    const { search, limit = 20, offset = 0, status } = options || {};

    let queryBuilder = this.database
      .selectFrom("games")
      .leftJoin("user", "games.ownerUserId", "user.id")
      .leftJoin(
        (eb) =>
          eb
            .selectFrom("jobs")
            .select(["jobs.gameId", "jobs.id"])
            .distinctOn("jobs.gameId")
            .where("jobs.type", "like", "%-generation")
            .orderBy("jobs.gameId")
            .orderBy("jobs.createdAt", "desc")
            .as("latestJobs"),
        (join) => join.onRef("latestJobs.gameId", "=", "games.id"),
      )
      .leftJoin("jobs", "jobs.id", "latestJobs.id")
      .leftJoin(
        (eb) =>
          eb
            .selectFrom("gameVersions")
            .select(["gameVersions.gameId", "gameVersions.version"])
            .where("gameVersions.isActive", "=", true)
            .as("latestVersions"),
        (join) => join.onRef("latestVersions.gameId", "=", "games.id"),
      )
      .select([
        "games.id",
        "games.slug",
        "games.title",
        "games.subtitle",
        "games.coverImageUrl",
        "games.chromeColor",
        "games.remixable",
        "games.remixedFromGameId",
        "games.manifest",
        "games.estimatedDurationMinutes",
        "games.ownerUserId",
        GAME_STATUS_CASE_SQL.as("status"),
        "games.createdAt",
        "games.updatedAt",
        "games.publishedGameVersionId",
        "games.rulebook",
        "user.username as ownerUsername",
        "user.avatarUrl as ownerAvatarUrl",
        // Only essential job fields for navigation
        "jobs.id as jobId",
        "latestVersions.version as latestVersion",
      ])
      .where("games.evaluation", "=", false)
      .where("games.ownerUserId", "=", ownerUserId)
      // Exclude unbuilt games (no build, no playable version, not published)
      .where((eb) =>
        eb.or([
          eb("games.currentBuildId", "is not", null),
          eb("games.publishedGameVersionId", "is not", null),
          eb.exists(
            eb
              .selectFrom("gameVersions")
              .select(sql`1`.as("one"))
              .whereRef("gameVersions.gameId", "=", "games.id")
              .where("gameVersions.engine", "=", "loom")
              .where("gameVersions.isActive", "=", true)
              .where("gameVersions.files", "is not", null)
              .where(sql<boolean>`jsonb_typeof(game_versions.files) = 'object'`)
              .where(sql<boolean>`game_versions.files <> '{}'::jsonb`),
          ),
        ]),
      );

    // Add status filter if provided
    if (status) {
      queryBuilder = queryBuilder.where(sql<boolean>`${GAME_STATUS_CASE_SQL} = ${status}`);
    }

    // Add search filter if provided
    if (search) {
      const searchTerm = `%${search.toLowerCase()}%`;
      queryBuilder = queryBuilder.where((eb) =>
        eb.or([eb("games.title", "ilike", searchTerm), eb("games.subtitle", "ilike", searchTerm)]),
      );
    }

    const query = await queryBuilder
      .orderBy("games.updatedAt", "desc")
      .limit(limit)
      .offset(offset)
      .execute();

    // Transform the result to include job information when available
    return query.map((row) => {
      const { jobId, ...gameFields } = row;

      return {
        ...gameFields,
        job: jobId
          ? {
              id: jobId,
              type: null,
              status: null,
              gameId: gameFields.id,
              currentStep: null,
              totalSteps: null,
              completedSteps: null,
              progress: null,
              error: null,
              result: null,
              createdAt: null,
              updatedAt: null,
              completedAt: null,
            }
          : null,
      };
    });
  }

  async hasCompletedBuild(gameId: number): Promise<boolean> {
    const row = await this.database
      .selectFrom("gameBuilds")
      .select(sql<number>`1`.as("exists"))
      .where("gameId", "=", gameId)
      .where("status", "=", "succeeded")
      .limit(1)
      .executeTakeFirst();
    return !!row;
  }

  // ---------------------------------------------------------------------------
  // Build lifecycle transitions
  // ---------------------------------------------------------------------------

  /**
   * Start a build: create a game_builds row and point current_build_id at it.
   * No-op if there's already an active build.
   */
  async transitionToBuilding(gameId: number, txn: KyselyDatabase = this.database): Promise<void> {
    const game = await txn
      .selectFrom("games")
      .select(["id", "currentBuildId"])
      .where("id", "=", gameId)
      .executeTakeFirst();

    if (!game || game.currentBuildId) {
      return;
    }

    const build = await txn
      .insertInto("gameBuilds")
      .values({
        gameId,
        status: "running",
        startedAt: new Date(),
      })
      .returning("id")
      .executeTakeFirst();

    if (!build) {
      return;
    }

    await txn
      .updateTable("games")
      .set({
        currentBuildId: build.id,
        updatedAt: new Date(),
      })
      .where("id", "=", gameId)
      .execute();
  }

  /**
   * Mark the current build as succeeded and clear current_build_id.
   */
  async transitionToBuilt(gameId: number, txn: KyselyDatabase = this.database): Promise<void> {
    await this.completeCurrentBuild(gameId, "succeeded", txn);

    await txn
      .updateTable("games")
      .set({
        currentBuildId: null,
        updatedAt: new Date(),
      })
      .where("id", "=", gameId)
      .execute();
  }

  /**
   * Publish a specific game version by its gameVersions.id.
   */
  async transitionToPublished(gameId: number, gameVersionId: number): Promise<void> {
    await this.database
      .updateTable("games")
      .set({
        publishedGameVersionId: gameVersionId,
        updatedAt: new Date(),
      })
      .where("id", "=", gameId)
      .execute();
  }

  /**
   * Mark the current build as failed and clear current_build_id.
   */
  async transitionBuildToFailed(
    gameId: number,
    txn: KyselyDatabase = this.database,
  ): Promise<void> {
    await this.completeCurrentBuild(gameId, "failed", txn);
    await txn
      .updateTable("games")
      .set({
        currentBuildId: null,
        updatedAt: new Date(),
      })
      .where("id", "=", gameId)
      .execute();
  }

  /**
   * Mark the current build as canceled and clear current_build_id.
   */
  async transitionBuildToCanceled(
    gameId: number,
    txn: KyselyDatabase = this.database,
  ): Promise<void> {
    await this.completeCurrentBuild(gameId, "canceled", txn);
    await txn
      .updateTable("games")
      .set({
        currentBuildId: null,
        updatedAt: new Date(),
      })
      .where("id", "=", gameId)
      .execute();
  }

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  /** Returns the id of the latest active loom version with files, or null if not built. */
  async findLatestActiveWithFiles(gameId: number, txn: KyselyDatabase = this.database) {
    return await txn
      .selectFrom("gameVersions")
      .select(["id", "version"])
      .where("gameId", "=", gameId)
      .where("engine", "=", "loom")
      .where("isActive", "=", true)
      .where("files", "is not", null)
      .where(sql<boolean>`jsonb_typeof(files) = 'object'`)
      .where(sql<boolean>`files <> '{}'::jsonb`)
      .orderBy("version", "desc")
      .executeTakeFirst();
  }

  private async completeCurrentBuild(
    gameId: number,
    buildStatus: GameBuildStatus,
    txn: KyselyDatabase = this.database,
  ): Promise<void> {
    const game = await txn
      .selectFrom("games")
      .select(["currentBuildId"])
      .where("id", "=", gameId)
      .executeTakeFirst();

    if (!game?.currentBuildId) {
      return;
    }

    await txn
      .updateTable("gameBuilds")
      .set({
        status: buildStatus,
        finishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where("id", "=", game.currentBuildId)
      .execute();
  }

  async updateRulebook(gameId: number, rulebook: string) {
    return await this.database
      .updateTable("games")
      .set({
        rulebook,
        updatedAt: new Date(),
      })
      .where("id", "=", gameId)
      .execute();
  }

  async incrementBuildingDuration(gameId: number, durationMs: number) {
    return await this.database
      .updateTable("games")
      .set((eb) => ({
        buildingDurationMs: eb("buildingDurationMs", "+", durationMs),
        updatedAt: new Date(),
      }))
      .where("id", "=", gameId)
      .execute();
  }

  async findRemixable(options?: { search?: string; limit?: number; offset?: number }) {
    const { search, limit = 20, offset = 0 } = options || {};

    let query = this.database
      .selectFrom("games")
      .leftJoin("user", "games.ownerUserId", "user.id")
      .leftJoin("games as remixedFromGame", "games.remixedFromGameId", "remixedFromGame.id")
      .innerJoin("gameVersions as publishedGv", (join) =>
        join.onRef("publishedGv.id", "=", "games.publishedGameVersionId"),
      )
      .select([
        "games.id",
        "games.slug",
        "games.title",
        "games.subtitle",
        "games.coverImageUrl",
        "games.chromeColor",
        "games.remixable",
        "games.remixedFromGameId",
        "games.manifest",
        "games.estimatedDurationMinutes",
        "games.ownerUserId",
        GAME_STATUS_CASE_SQL.as("status"),
        "games.createdAt",
        "games.updatedAt",
        "games.publishedGameVersionId",
        "games.rulebook",
        "user.username as ownerUsername",
        "user.avatarUrl as ownerAvatarUrl",
        "remixedFromGame.title as remixedFromGameTitle",
      ])
      .where("games.evaluation", "=", false)
      .where("games.remixable", "=", true)
      .where("games.publishedGameVersionId", "is not", null)
      .where("publishedGv.engine", "=", "loom");

    // Add search filter if provided
    if (search) {
      const searchTerm = `%${search.toLowerCase()}%`;
      query = query.where((eb) =>
        eb.or([eb("games.title", "ilike", searchTerm), eb("games.subtitle", "ilike", searchTerm)]),
      );
    }

    return await query.orderBy("games.createdAt", "desc").limit(limit).offset(offset).execute();
  }

  /**
   * Find recommended games for Reddit cross-promotion.
   * Returns games with their latest Reddit post info for building links.
   */
  async findRedditRecommended(slugs: string[]): Promise<
    Array<{
      slug: string;
      title: string;
      subredditName: string | null;
      postId: string | null;
    }>
  > {
    if (slugs.length === 0) {
      return [];
    }

    // Get games with their latest external post
    const games = await this.database
      .selectFrom("games")
      .leftJoin(
        (eb) =>
          eb
            .selectFrom("externalPosts")
            .select([
              "externalPosts.gameSlug",
              "externalPosts.subredditName",
              "externalPosts.postId",
            ])
            .distinctOn("externalPosts.gameSlug")
            .where("externalPosts.platform", "=", "reddit")
            .orderBy("externalPosts.gameSlug")
            .orderBy("externalPosts.date", "desc")
            .as("latestPosts"),
        (join) => join.onRef("latestPosts.gameSlug", "=", "games.slug"),
      )
      .select(["games.slug", "games.title", "latestPosts.subredditName", "latestPosts.postId"])
      .where("games.slug", "in", slugs)
      .where("games.publishedGameVersionId", "is not", null)
      .execute();

    // Sort results to match the input slugs order
    const gamesBySlug = new Map(games.map((g) => [g.slug, g]));
    return slugs
      .map((slug) => gamesBySlug.get(slug))
      .filter((g): g is NonNullable<typeof g> => g !== undefined);
  }

  async findCommunityGames(options?: { search?: string; limit?: number; offset?: number }) {
    const { search, limit = 20, offset = 0 } = options || {};

    let query = this.database
      .selectFrom("games")
      .leftJoin("user", "games.ownerUserId", "user.id")
      .leftJoin("games as remixedFromGame", "games.remixedFromGameId", "remixedFromGame.id")
      .innerJoin("gameVersions as publishedGv", (join) =>
        join.onRef("publishedGv.id", "=", "games.publishedGameVersionId"),
      )
      .select([
        "games.id",
        "games.slug",
        "games.title",
        "games.subtitle",
        "games.coverImageUrl",
        "games.chromeColor",
        "games.remixable",
        "games.remixedFromGameId",
        "games.manifest",
        "games.estimatedDurationMinutes",
        "games.ownerUserId",
        GAME_STATUS_CASE_SQL.as("status"),
        "games.createdAt",
        "games.updatedAt",
        "games.publishedGameVersionId",
        "games.rulebook",
        "user.username as ownerUsername",
        "user.avatarUrl as ownerAvatarUrl",
        "remixedFromGame.title as remixedFromGameTitle",
      ])
      .where("games.remixable", "=", false)
      .where("games.publishedGameVersionId", "is not", null)
      .where("games.evaluation", "=", false)
      .where("games.ownerUserId", "!=", SYSTEM_OWNER_ID)
      .where("publishedGv.engine", "=", "loom");

    // Add search filter if provided
    if (search) {
      const searchTerm = `%${search.toLowerCase()}%`;
      query = query.where((eb) =>
        eb.or([eb("games.title", "ilike", searchTerm), eb("games.subtitle", "ilike", searchTerm)]),
      );
    }

    return await query.orderBy("games.createdAt", "desc").limit(limit).offset(offset).execute();
  }
}
