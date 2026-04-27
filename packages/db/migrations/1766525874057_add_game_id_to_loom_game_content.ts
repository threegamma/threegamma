import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add game_id column (nullable first for backfill)
  await db.schema.alterTable("loom_game_content").addColumn("game_id", "integer").execute();

  // Backfill existing rows by looking up game_id from games table using slug
  await sql`
    UPDATE loom_game_content 
    SET game_id = games.id 
    FROM games 
    WHERE loom_game_content.game_slug = games.slug
  `.execute(db);

  // Add foreign key constraint
  await db.schema
    .alterTable("loom_game_content")
    .addForeignKeyConstraint("loom_game_content_game_id_fkey", ["game_id"], "games", ["id"])
    .onDelete("cascade")
    .execute();

  // Add index on game_id for efficient lookups
  await db.schema
    .createIndex("loom_game_content_game_id_idx")
    .on("loom_game_content")
    .column("game_id")
    .execute();

  // Add composite index for common query patterns
  await db.schema
    .createIndex("loom_game_content_game_id_type_idx")
    .on("loom_game_content")
    .columns(["game_id", "content_type"])
    .execute();

  // Add index for player content queries by game_id
  await sql`CREATE INDEX loom_game_content_game_id_player_idx ON loom_game_content(game_id, player_id) WHERE player_id IS NOT NULL`.execute(
    db,
  );
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop the indexes
  await db.schema.dropIndex("loom_game_content_game_id_player_idx").execute();
  await db.schema.dropIndex("loom_game_content_game_id_type_idx").execute();
  await db.schema.dropIndex("loom_game_content_game_id_idx").execute();

  // Drop the foreign key constraint
  await db.schema
    .alterTable("loom_game_content")
    .dropConstraint("loom_game_content_game_id_fkey")
    .execute();

  // Drop the column
  await db.schema.alterTable("loom_game_content").dropColumn("game_id").execute();
}
