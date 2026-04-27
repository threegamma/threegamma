import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add rulebook column to game_versions table
  await db.schema.alterTable("game_versions").addColumn("rulebook", "text").execute();

  // Backfill: Copy rulebook from games table to all existing game_versions
  // This ensures all existing versions have the "base" rulebook from their game
  await db
    .updateTable("game_versions")
    .set({
      rulebook: db
        .selectFrom("games")
        .select("games.rulebook")
        .whereRef("games.id", "=", "game_versions.game_id"),
    })
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Remove rulebook column from game_versions table
  await db.schema.alterTable("game_versions").dropColumn("rulebook").execute();
}
