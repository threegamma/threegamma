import type { Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropIndex("idx_game_submissions_unique").execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .createIndex("idx_game_submissions_unique")
    .on("game_submissions")
    .columns(["game_slug", "user_id", "target_date"])
    .unique()
    .execute();
}
