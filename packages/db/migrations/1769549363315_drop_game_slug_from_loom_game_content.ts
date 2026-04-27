import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Ensure all rows have game_id (delete orphans if any)
  await sql`DELETE FROM loom_game_content WHERE game_id IS NULL`.execute(db);

  // Make game_id NOT NULL
  await db.schema
    .alterTable("loom_game_content")
    .alterColumn("game_id", (col) => col.setNotNull())
    .execute();

  // Drop old unique constraint that uses game_slug
  await db.schema
    .alterTable("loom_game_content")
    .dropConstraint("loom_game_content_unique")
    .execute();

  // Add new unique constraint using game_id
  await db.schema
    .alterTable("loom_game_content")
    .addUniqueConstraint("loom_game_content_unique", [
      "game_id",
      "content_type",
      "key",
      "player_id",
    ])
    .execute();

  // Drop old indexes that use game_slug
  await db.schema.dropIndex("loom_game_content_game_slug_idx").execute();
  await db.schema.dropIndex("loom_game_content_game_type_idx").execute();
  await db.schema.dropIndex("loom_game_content_player_idx").execute();

  // Drop the game_slug column
  await db.schema.alterTable("loom_game_content").dropColumn("game_slug").execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Re-add game_slug column
  await db.schema
    .alterTable("loom_game_content")
    .addColumn("game_slug", "text", (col) => col.notNull().defaultTo(""))
    .execute();

  // Backfill game_slug from games table
  await sql`
		UPDATE loom_game_content 
		SET game_slug = games.slug 
		FROM games 
		WHERE loom_game_content.game_id = games.id
	`.execute(db);

  // Re-add old indexes
  await db.schema
    .createIndex("loom_game_content_game_slug_idx")
    .on("loom_game_content")
    .column("game_slug")
    .execute();

  await db.schema
    .createIndex("loom_game_content_game_type_idx")
    .on("loom_game_content")
    .columns(["game_slug", "content_type"])
    .execute();

  await sql`CREATE INDEX loom_game_content_player_idx ON loom_game_content(game_slug, player_id) WHERE player_id IS NOT NULL`.execute(
    db,
  );

  // Drop new unique constraint
  await db.schema
    .alterTable("loom_game_content")
    .dropConstraint("loom_game_content_unique")
    .execute();

  // Re-add old unique constraint
  await db.schema
    .alterTable("loom_game_content")
    .addUniqueConstraint("loom_game_content_unique", [
      "game_slug",
      "content_type",
      "key",
      "player_id",
    ])
    .execute();

  // Make game_id nullable again
  await db.schema
    .alterTable("loom_game_content")
    .alterColumn("game_id", (col) => col.dropNotNull())
    .execute();
}
