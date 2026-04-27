import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("games")
    .addColumn("sent_for_reddit_publishing", "boolean", (col) => col.notNull().defaultTo(false))
    .addColumn("reddit_published_game_version_id", "integer")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`ALTER TABLE games DROP COLUMN IF EXISTS reddit_published_game_version_id`.execute(db);
  await sql`ALTER TABLE games DROP COLUMN IF EXISTS sent_for_reddit_publishing`.execute(db);
}
