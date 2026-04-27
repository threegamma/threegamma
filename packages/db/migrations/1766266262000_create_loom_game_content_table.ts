import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("loom_game_content")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_slug", "text", (col) => col.notNull())
    .addColumn("content_type", "text", (col) => col.notNull())
    .addColumn("key", "text")
    .addColumn("player_id", "text")
    .addColumn("content", "jsonb", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addUniqueConstraint("loom_game_content_unique", [
      "game_slug",
      "content_type",
      "key",
      "player_id",
    ])
    .execute();

  // Index for common query: get all content for a game
  await db.schema
    .createIndex("loom_game_content_game_slug_idx")
    .on("loom_game_content")
    .column("game_slug")
    .execute();

  // Index for type lookups within a game
  await db.schema
    .createIndex("loom_game_content_game_type_idx")
    .on("loom_game_content")
    .columns(["game_slug", "content_type"])
    .execute();

  // Index for player content queries
  await sql`CREATE INDEX loom_game_content_player_idx ON loom_game_content(game_slug, player_id) WHERE player_id IS NOT NULL`.execute(
    db,
  );
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("loom_game_content").execute();
}
