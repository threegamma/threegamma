import type { Kysely } from "kysely";
import { sql } from "kysely";
import type { Database } from "../database";

interface Asset {
  id: number;
  gameId: number;
  gameVersionId: number;
  slug: string;
  url: string;
  mimeType: string;
  assetType: "image" | "sound";
  category: "in_game" | "sticker";
  transparent: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export class AssetRepository {
  private database: Kysely<Database>;

  constructor(database: Kysely<Database>) {
    this.database = database;
  }

  async getAssetsForGameVersion(gameVersionId: number): Promise<Asset[]> {
    const gameVersion = await this.database
      .selectFrom("gameVersions")
      .select(["gameId", "version", "ancestorGameVersionIds"])
      .where("id", "=", gameVersionId)
      .executeTakeFirst();

    if (!gameVersion) {
      return [];
    }

    const ancestorIds = gameVersion.ancestorGameVersionIds as number[] | null;

    let query = this.database
      .selectFrom("gameAssets as ga")
      .innerJoin("gameVersions as gv", "ga.gameVersionId", "gv.id")
      .select([
        "ga.id",
        "ga.gameId",
        "ga.gameVersionId",
        "ga.slug",
        "ga.url",
        "ga.mimeType",
        "ga.assetType",
        "ga.category",
        "ga.transparent",
        "ga.createdAt",
        "ga.updatedAt",
        sql<number>`gv.version`.as("version"),
      ])
      .where("ga.gameId", "=", gameVersion.gameId);

    if (ancestorIds) {
      const lineageIds = [gameVersionId, ...ancestorIds];
      query = query.where("ga.gameVersionId", "in", lineageIds);
    } else {
      query = query.where("gv.version", "<=", gameVersion.version);
    }

    const assets = await query
      .orderBy("ga.slug")
      .orderBy("gv.version", "desc")
      .orderBy("ga.createdAt", "desc")
      .orderBy("ga.id", "desc")
      .execute();

    const deduplicatedAssets = new Map<string, Asset>();
    for (const asset of assets) {
      if (!deduplicatedAssets.has(asset.slug)) {
        deduplicatedAssets.set(asset.slug, {
          id: asset.id,
          gameId: asset.gameId,
          gameVersionId: asset.gameVersionId,
          slug: asset.slug,
          url: asset.url,
          mimeType: asset.mimeType,
          assetType: asset.assetType,
          category: asset.category,
          transparent: asset.transparent,
          createdAt: asset.createdAt,
          updatedAt: asset.updatedAt,
        });
      }
    }

    return Array.from(deduplicatedAssets.values());
  }

  async createAsset(
    gameId: number,
    gameVersionId: number,
    slug: string,
    url: string,
    mimeType: string,
    assetType: "image" | "sound" = "image",
    category: "in_game" | "sticker" = "in_game",
    transparent: boolean = false,
  ): Promise<Asset> {
    return await this.database
      .insertInto("gameAssets")
      .values({
        gameId,
        gameVersionId,
        slug,
        url,
        mimeType,
        assetType,
        category,
        transparent,
      })
      .returning([
        "id",
        "gameId",
        "gameVersionId",
        "slug",
        "url",
        "mimeType",
        "assetType",
        "category",
        "transparent",
        "createdAt",
        "updatedAt",
      ])
      .executeTakeFirstOrThrow();
  }

  async findBySlug(gameId: number, slug: string): Promise<Asset | null> {
    const result = await this.database
      .selectFrom("gameAssets")
      .selectAll()
      .where("gameId", "=", gameId)
      .where("slug", "=", slug)
      .orderBy("gameVersionId", "desc")
      .executeTakeFirst();

    return result || null;
  }

  async deleteAsset(id: number): Promise<void> {
    await this.database.deleteFrom("gameAssets").where("id", "=", id).execute();
  }

  async findById(id: number): Promise<Asset | null> {
    const result = await this.database
      .selectFrom("gameAssets")
      .selectAll()
      .where("id", "=", id)
      .executeTakeFirst();

    return result || null;
  }
}
