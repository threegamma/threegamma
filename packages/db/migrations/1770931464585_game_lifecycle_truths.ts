import { type Kysely, sql } from "kysely";

/**
 * Replace the string `status` column on games with derived state.
 *
 * Game status is now computed from three truth columns:
 *   - current_build_id  → non-null means "building"
 *   - playable_version  → non-null means "built" (has a playable version)
 *   - published_version → non-null means "published"
 *
 * Priority: published > building > built > unbuilt
 *
 * A new `game_builds` table tracks individual build attempts.
 */
export async function up(db: Kysely<any>): Promise<void> {
  // 1. Create game_builds table
  await db.schema
    .createTable("game_builds")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("status", "text", (col) =>
      col.notNull().check(sql`status in ('queued', 'running', 'succeeded', 'failed', 'canceled')`),
    )
    .addColumn("error", "text")
    .addColumn("candidate_version", "integer")
    .addColumn("started_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("finished_at", "timestamp")
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("game_builds_game_id_started_at_idx")
    .on("game_builds")
    .columns(["game_id", "started_at"])
    .execute();

  // 2. Add truth columns to games
  await db.schema
    .alterTable("games")
    .addColumn("current_build_id", "integer")
    .addColumn("playable_version", "integer")
    .execute();

  // FK: current_build_id → game_builds(id), nulled on delete
  await sql`
    ALTER TABLE games
    ADD CONSTRAINT games_current_build_id_fkey
    FOREIGN KEY (current_build_id)
    REFERENCES game_builds(id)
    ON DELETE SET NULL
  `.execute(db);

  // FK: playable_version → game_versions(game_id, version)
  await sql`
    ALTER TABLE games
    ADD CONSTRAINT games_playable_version_fkey
    FOREIGN KEY (id, playable_version)
    REFERENCES game_versions(game_id, version)
  `.execute(db);

  // 3. Backfill playable_version from game_versions for existing games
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
  `.execute(db);

  // For published games that don't have a playable_version yet, use published_version
  await sql`
    UPDATE games
    SET playable_version = published_version
    WHERE published_version IS NOT NULL
      AND playable_version IS NULL
  `.execute(db);

  // 4. Drop the old status column
  await sql`ALTER TABLE games DROP CONSTRAINT IF EXISTS games_status_check`.execute(db);
  await sql`ALTER TABLE games DROP CONSTRAINT IF EXISTS games_status_consistency_check`.execute(db);
  await sql`ALTER TABLE games DROP COLUMN IF EXISTS status`.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  // Restore status column
  await db.schema
    .alterTable("games")
    .addColumn("status", "text", (col) => col.notNull().defaultTo("creating_rulebook"))
    .execute();

  // Backfill from truth columns
  await sql`
    UPDATE games
    SET status = CASE
      WHEN published_version IS NOT NULL THEN 'published'
      WHEN current_build_id IS NOT NULL THEN 'building'
      WHEN playable_version IS NOT NULL THEN 'draft'
      ELSE 'creating_rulebook'
    END
  `.execute(db);

  // Restore old CHECK constraint
  await sql`
    ALTER TABLE games ADD CONSTRAINT games_status_check
    CHECK (status IN ('creating_rulebook', 'rulebook_submitted', 'generating', 'remixing', 'generating_remix', 'draft', 'published', 'generation_failed', 'canceled'))
  `.execute(db);

  // Drop truth columns and game_builds table
  await sql`ALTER TABLE games DROP CONSTRAINT IF EXISTS games_current_build_id_fkey`.execute(db);
  await sql`ALTER TABLE games DROP CONSTRAINT IF EXISTS games_playable_version_fkey`.execute(db);
  await db.schema
    .alterTable("games")
    .dropColumn("current_build_id")
    .dropColumn("playable_version")
    .execute();

  await db.schema.dropIndex("game_builds_game_id_started_at_idx").ifExists().execute();
  await db.schema.dropTable("game_builds").ifExists().execute();
}
