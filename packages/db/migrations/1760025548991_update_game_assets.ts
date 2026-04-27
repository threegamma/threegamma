import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("game_assets").ifExists().cascade().execute();

  await db.schema
    .createTable("game_assets")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("game_version_id", "integer", (col) =>
      col.notNull().references("game_versions.id").onDelete("cascade"),
    )
    .addColumn("slug", "varchar(255)", (col) => col.notNull())
    .addColumn("url", "text", (col) => col.notNull())
    .addColumn("mime_type", "varchar(100)", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("game_assets_game_version_id_idx")
    .on("game_assets")
    .column("game_version_id")
    .execute();

  await db.schema
    .createIndex("game_assets_game_id_slug_unique")
    .on("game_assets")
    .columns(["game_id", "slug"])
    .unique()
    .execute();

  await sql`CREATE TRIGGER update_game_assets_updated_at BEFORE UPDATE ON game_assets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`DROP TRIGGER IF EXISTS update_game_assets_updated_at ON game_assets`.execute(db);
  await db.schema.dropTable("game_assets").ifExists().cascade().execute();

  await db.schema
    .createTable("game_assets")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("asset_type", "varchar(50)", (col) => col.notNull())
    .addColumn("name", "varchar(255)", (col) => col.notNull())
    .addColumn("data", "jsonb", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("game_assets_game_id_type_idx")
    .on("game_assets")
    .columns(["game_id", "asset_type"])
    .execute();

  await sql`CREATE TRIGGER update_game_assets_updated_at BEFORE UPDATE ON game_assets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
}
