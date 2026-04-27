import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // External posts table for storing references to daily puzzle posts across platforms
  await db.schema
    .createTable("external_posts")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("post_id", "text", (col) => col.notNull())
    .addColumn("date", "text", (col) => col.notNull())
    .addColumn("game_slug", "text", (col) => col.notNull())
    .addColumn("platform", "text", (col) => col.notNull())
    .addColumn("subreddit_name", "text")
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Unique constraint to prevent duplicate posts for the same date/game/platform/subreddit
  await db.schema
    .alterTable("external_posts")
    .addUniqueConstraint("unique_post_date_game_platform_subreddit", [
      "date",
      "game_slug",
      "platform",
      "subreddit_name",
    ])
    .execute();

  // Index for efficient lookups by game_slug, platform, and date
  await db.schema
    .createIndex("idx_external_posts_game_platform_date")
    .on("external_posts")
    .columns(["game_slug", "platform", "date"])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("external_posts").execute();
}
