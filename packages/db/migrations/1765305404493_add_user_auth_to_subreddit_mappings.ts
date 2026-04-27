import type { Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  // Add new columns for API key auth
  await db.schema
    .alterTable("subreddit_game_mappings")
    .addColumn("api_key_hash", "text")
    .addColumn("status", "text", (col) => col.notNull().defaultTo("verified"))
    .execute();

  // Index for API key lookup (used on every Reddit request)
  await db.schema
    .createIndex("idx_subreddit_game_mappings_api_key_hash")
    .on("subreddit_game_mappings")
    .column("api_key_hash")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropIndex("idx_subreddit_game_mappings_api_key_hash").execute();

  await db.schema
    .alterTable("subreddit_game_mappings")
    .dropColumn("status")
    .dropColumn("api_key_hash")
    .execute();
}
