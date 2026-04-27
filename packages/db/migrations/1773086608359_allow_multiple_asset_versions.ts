import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex("game_assets_game_id_slug_unique").ifExists().execute();

  await db.schema
    .createIndex("game_assets_game_id_slug_idx")
    .on("game_assets")
    .columns(["game_id", "slug"])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex("game_assets_game_id_slug_idx").ifExists().execute();

  await db.schema
    .createIndex("game_assets_game_id_slug_unique")
    .on("game_assets")
    .columns(["game_id", "slug"])
    .unique()
    .execute();
}
