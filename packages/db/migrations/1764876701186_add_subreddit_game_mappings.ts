import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Subreddit to game mappings table
  await db.schema
    .createTable("subreddit_game_mappings")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("subreddit_name", "text", (col) => col.notNull().unique())
    .addColumn("game_id", "integer", (col) => col.notNull())
    .addColumn("post_name", "text")
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Foreign key constraint to games table
  await db.schema
    .alterTable("subreddit_game_mappings")
    .addForeignKeyConstraint(
      "subreddit_game_mappings_game_id_fkey",
      ["game_id"],
      "games",
      ["id"],
      (cb) => cb.onDelete("cascade"),
    )
    .execute();

  // Index for efficient lookups by subreddit name
  await db.schema
    .createIndex("idx_subreddit_game_mappings_subreddit_name")
    .on("subreddit_game_mappings")
    .column("subreddit_name")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("subreddit_game_mappings").execute();
}
