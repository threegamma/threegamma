import { type Kysely, sql } from "kysely";

/**
 * Drop the legacy published_version and playable_version columns from games.
 * These were kept during the initial deploy of published_game_version_id (1773100000000)
 * to avoid breaking the running API code during the deploy window.
 */
export async function up(db: Kysely<any>): Promise<void> {
  await sql`ALTER TABLE games DROP CONSTRAINT IF EXISTS games_playable_version_fkey`.execute(db);
  await sql`ALTER TABLE games DROP CONSTRAINT IF EXISTS games_published_version_fkey`.execute(db);

  await db.schema
    .alterTable("games")
    .dropColumn("playable_version")
    .dropColumn("published_version")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("games")
    .addColumn("published_version", "integer")
    .addColumn("playable_version", "integer")
    .execute();

  // Restore published_version from the FK
  await sql`
    UPDATE games g
    SET published_version = gv.version,
        playable_version  = gv.version
    FROM game_versions gv
    WHERE gv.id = g.published_game_version_id
      AND g.published_game_version_id IS NOT NULL
  `.execute(db);

  // Restore playable_version for built-but-not-published games
  await sql`
    WITH latest_playable AS (
      SELECT DISTINCT ON (gv.game_id) gv.game_id, gv.version
      FROM game_versions gv
      WHERE gv.engine = 'loom'
        AND gv.is_active = true
        AND gv.files IS NOT NULL
        AND jsonb_typeof(gv.files) = 'object'
        AND gv.files <> '{}'::jsonb
      ORDER BY gv.game_id, gv.version DESC
    )
    UPDATE games g
    SET playable_version = lp.version
    FROM latest_playable lp
    WHERE g.id = lp.game_id
      AND g.playable_version IS NULL
  `.execute(db);

  await sql`
    ALTER TABLE games
    ADD CONSTRAINT games_playable_version_fkey
    FOREIGN KEY (id, playable_version)
    REFERENCES game_versions(game_id, version)
  `.execute(db);
}
