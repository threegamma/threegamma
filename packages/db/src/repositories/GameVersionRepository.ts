import { logger } from "@fifth-door/logger";
import { type Kysely, sql } from "kysely";
import type { Database, KyselyDatabase } from "../database";
import type { GameEngineType } from "../types";

export class GameVersionRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async findPublishedVersion(publishedGameVersionId: number) {
    return await this.database
      .selectFrom("gameVersions")
      .selectAll()
      .where("id", "=", publishedGameVersionId)
      .executeTakeFirst();
  }

  async findLatestActiveByGameId(gameId: number) {
    return await this.database
      .selectFrom("gameVersions")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("isActive", "=", true)
      .orderBy("version", "desc")
      .executeTakeFirst();
  }

  async findAllByGameId(gameId: number) {
    return await this.database
      .selectFrom("gameVersions")
      .selectAll()
      .where("gameId", "=", gameId)
      .orderBy("version", "desc")
      .execute();
  }

  async findById(id: number) {
    return await this.database
      .selectFrom("gameVersions")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();
  }

  async findByGameIdAndVersion(gameId: number, version: number) {
    return await this.database
      .selectFrom("gameVersions")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("version", "=", version)
      .executeTakeFirst();
  }

  async findFilesById(id: number) {
    return await this.database
      .selectFrom("gameVersions")
      .select("files")
      .where("id", "=", id)
      .executeTakeFirst();
  }

  async createNextVersion(
    gameId: number,
    data: {
      files?: Record<string, string> | null;
      engine: GameEngineType;
      rulebook?: string | null;
      rolledBackFrom?: number | null;
      sdkVersion?: string | null;
      forkedFromVersion?: number | null;
      ancestorGameVersionIds?: number[] | null;
    },
    isActive: boolean = true,
    txn: KyselyDatabase = this.database,
  ) {
    const latestVersion = await txn
      .selectFrom("gameVersions")
      .select(({ fn }) => [fn.max("version").as("maxVersion")])
      .where("gameId", "=", gameId)
      .executeTakeFirst();

    const nextVersion = (latestVersion?.maxVersion || 0) + 1;

    const versionResult = await txn
      .insertInto("gameVersions")
      .values({
        gameId,
        version: nextVersion,
        files: data.files ? JSON.stringify(data.files) : null,
        engine: data.engine,
        rulebook: data.rulebook || null,
        isActive,
        rolledBackFrom: data.rolledBackFrom || null,
        sdkVersion: data.sdkVersion || null,
        forkedFromVersion: data.forkedFromVersion || null,
        ancestorGameVersionIds: data.ancestorGameVersionIds
          ? JSON.stringify(data.ancestorGameVersionIds)
          : null,
      })
      .returning(["id", "version"])
      .executeTakeFirst();

    if (versionResult && isActive) {
      await txn
        .updateTable("gameVersions")
        .set({ isActive: false })
        .where("gameId", "=", gameId)
        .where("id", "!=", versionResult.id)
        .execute();
    }

    return versionResult;
  }

  async activateVersion(versionId: number, gameId: number) {
    // First, deactivate all other versions for this game
    await this.database
      .updateTable("gameVersions")
      .set({ isActive: false })
      .where("gameId", "=", gameId)
      .execute();

    // Then activate the target version
    return await this.database
      .updateTable("gameVersions")
      .set({ isActive: true })
      .where("id", "=", versionId)
      .returning(["id", "version"])
      .executeTakeFirst();
  }

  async updateVersion(
    versionId: number,
    data: {
      files?: Record<string, string> | null;
      rulebook?: string | null;
      sdkVersion?: string | null;
      spec?: string | null;
      summary?: string | null;
      versionStatus?: "draft" | "built";
    },
  ) {
    const updateData: Record<string, unknown> = {};

    if (data.files !== undefined) {
      updateData.files = data.files ? JSON.stringify(data.files) : null;
    }
    if (data.rulebook !== undefined) {
      updateData.rulebook = data.rulebook;
    }
    if (data.sdkVersion !== undefined) {
      updateData.sdkVersion = data.sdkVersion;
    }
    if (data.spec !== undefined) {
      updateData.spec = data.spec;
    }
    if (data.summary !== undefined) {
      updateData.summary = data.summary;
    }
    if (data.versionStatus !== undefined) {
      updateData.versionStatus = data.versionStatus;
    }

    return await this.database
      .updateTable("gameVersions")
      .set(updateData)
      .where("id", "=", versionId)
      .returning(["id", "version"])
      .executeTakeFirst();
  }

  async updateActiveVersionFiles(
    versionId: number,
    files: Record<string, string>,
    txn: KyselyDatabase = this.database,
  ): Promise<void> {
    await txn
      .updateTable("gameVersions")
      .set({
        files: JSON.stringify(files),
        updatedAt: new Date(),
      })
      .where("id", "=", versionId)
      .execute();
  }

  async deleteByGameId(gameId: number) {
    return await this.database.deleteFrom("gameVersions").where("gameId", "=", gameId).execute();
  }

  async hasSpecForGame(gameId: number): Promise<boolean> {
    const row = await this.database
      .selectFrom("gameVersions")
      .select(sql<number>`1`.as("exists"))
      .where("gameId", "=", gameId)
      .where("spec", "is not", null)
      .limit(1)
      .executeTakeFirst();
    return !!row;
  }

  async canRollback(gameId: number): Promise<boolean> {
    const count = await this.database
      .selectFrom("gameVersions")
      .select(({ fn }) => [fn.count<number>("id").as("count")])
      .where("gameId", "=", gameId)
      .executeTakeFirst();

    return (count?.count ?? 0) >= 2;
  }

  async rollbackToVersion(gameId: number, targetVersionNumber: number) {
    const targetVersion = await this.database
      .selectFrom("gameVersions")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("version", "=", targetVersionNumber)
      .executeTakeFirst();

    if (!targetVersion) {
      throw new Error(`Version ${targetVersionNumber} not found for game ${gameId}`);
    }

    await this.activateVersion(targetVersion.id, gameId);

    return { id: targetVersion.id, version: targetVersion.version };
  }

  /**
   * Returns the active version to write to. Forks a new draft version when
   * the active version should not be mutated: either it's the published
   * snapshot or it's already been through a completed build.
   */
  async ensureDraftVersion(gameId: number, publishedGameVersionId: number | null) {
    const version = await this.findLatestActiveByGameId(gameId);
    if (!version) return null;

    const isPublished = publishedGameVersionId != null && publishedGameVersionId === version.id;
    const isCompleted = version.versionStatus === "built";

    if (!isPublished && !isCompleted) {
      return version;
    }

    const files = version.files as Record<string, string> | null;
    const sourceFiles: Record<string, string> = {};
    if (files) {
      for (const [path, content] of Object.entries(files)) {
        if (!path.startsWith("dist/")) {
          sourceFiles[path] = content;
        }
      }
    }
    const parentAncestors = (version.ancestorGameVersionIds as number[] | null) ?? [];
    const newVersion = await this.createNextVersion(gameId, {
      files: sourceFiles,
      engine: version.engine,
      rulebook: version.rulebook,
      sdkVersion: version.sdkVersion,
      forkedFromVersion: version.version,
      ancestorGameVersionIds: [version.id, ...parentAncestors],
    });
    if (!newVersion) return version;
    logger.info("Forked new draft version", {
      gameId,
      sourceVersion: version.version,
      newVersionId: newVersion.id,
      reason: isPublished ? "published" : "completed",
    });
    return {
      ...version,
      id: newVersion.id,
      version: newVersion.version,
      files: sourceFiles as typeof version.files,
    };
  }

  async closeDatabase() {
    await this.database.destroy();
  }
}
