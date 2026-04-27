import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.createType("asset_category").asEnum(["in_game", "sticker"]).execute();

  await db.schema
    .alterTable("game_assets")
    .addColumn("category", sql`asset_category`, (col) => col.notNull().defaultTo("in_game"))
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("game_assets").dropColumn("category").execute();

  await sql`DROP TYPE IF EXISTS asset_category`.execute(db);
}
