import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("subreddit_game_mappings").addColumn("metadata", sql`jsonb`).execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("subreddit_game_mappings").dropColumn("metadata").execute();
}
