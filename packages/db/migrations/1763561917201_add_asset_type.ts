import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Create asset_type enum
  await db.schema.createType("asset_type").asEnum(["image", "sound"]).execute();

  // Add assetType column with default value 'image' for backwards compatibility
  await db.schema
    .alterTable("game_assets")
    .addColumn("asset_type", sql`asset_type`, (col) => col.notNull().defaultTo("image"))
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop the column first
  await db.schema.alterTable("game_assets").dropColumn("asset_type").execute();

  // Then drop the enum type
  await sql`DROP TYPE IF EXISTS asset_type`.execute(db);
}
