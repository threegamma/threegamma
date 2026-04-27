import { type Kysely, sql } from "kysely";

/**
 * Add games.published_game_version_id — a direct FK to game_versions.id that
 * replaces the composite (game_id, published_version) reference.
 *
 * This migration only ADDS the new column and backfills it. The old columns
 * (published_version, playable_version) are intentionally kept so the
 * currently-running API code continues to work during deploy (migrations run
 * before the new API code is live). A follow-up migration will drop those
 * columns once this deploy is verified.
 */
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("games").addColumn("published_game_version_id", "integer").execute();

  await sql`
    ALTER TABLE games
    ADD CONSTRAINT games_published_game_version_id_fkey
    FOREIGN KEY (published_game_version_id)
    REFERENCES game_versions(id)
    ON DELETE RESTRICT
  `.execute(db);

  // Backfill: map (game_id, published_version) → game_versions.id
  await sql`
    UPDATE games g
    SET published_game_version_id = gv.id
    FROM game_versions gv
    WHERE gv.game_id = g.id
      AND gv.version = g.published_version
      AND g.published_version IS NOT NULL
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`ALTER TABLE games DROP CONSTRAINT IF EXISTS games_published_game_version_id_fkey`.execute(
    db,
  );
  await db.schema.alterTable("games").dropColumn("published_game_version_id").execute();
}
