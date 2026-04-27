import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // =============================================================================
  // Fix 1: games.published_version FK to use composite key
  // =============================================================================

  // Drop existing FK constraint on games.published_version
  await sql`ALTER TABLE games DROP CONSTRAINT IF EXISTS games_published_version_fkey`.execute(db);

  // Convert published_version from game_versions.id to game_versions.version
  // This handles cases where published_version currently stores game_versions.id
  await sql`
    UPDATE games g
    SET published_version = gv.version
    FROM game_versions gv
    WHERE g.published_version = gv.id AND g.id = gv.game_id
  `.execute(db);

  // Clear any orphaned published_version values (where the version no longer exists)
  await sql`
    UPDATE games g
    SET published_version = NULL
    WHERE published_version IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM game_versions gv 
        WHERE gv.game_id = g.id AND gv.version = g.published_version
      )
  `.execute(db);

  // Add composite FK: (games.id, games.published_version) -> (game_versions.game_id, game_versions.version)
  // This FK allows NULL values (games don't have to be published)
  await sql`
    ALTER TABLE games 
    ADD CONSTRAINT games_published_version_fkey 
    FOREIGN KEY (id, published_version) 
    REFERENCES game_versions(game_id, version)
  `.execute(db);

  // =============================================================================
  // Fix 2: scenario_results to use version numbers instead of version IDs
  // =============================================================================

  // Add game_id column to scenario_results
  await db.schema.alterTable("scenario_results").addColumn("game_id", "integer").execute();

  // Populate game_id from scenarios table (join through scenario_id)
  await sql`
    UPDATE scenario_results sr
    SET game_id = s.game_id
    FROM scenarios s
    WHERE sr.scenario_id = s.id
  `.execute(db);

  // Make game_id NOT NULL now that it's populated
  await sql`ALTER TABLE scenario_results ALTER COLUMN game_id SET NOT NULL`.execute(db);

  // Add game_version column with version NUMBER
  await db.schema.alterTable("scenario_results").addColumn("game_version", "integer").execute();

  // Populate game_version from game_versions table (convert ID to version number)
  await sql`
    UPDATE scenario_results sr
    SET game_version = gv.version
    FROM game_versions gv
    WHERE sr.game_version_id = gv.id
  `.execute(db);

  // Make game_version NOT NULL now that it's populated
  await sql`ALTER TABLE scenario_results ALTER COLUMN game_version SET NOT NULL`.execute(db);

  // Drop old FK constraint on game_version_id
  await sql`ALTER TABLE scenario_results DROP CONSTRAINT IF EXISTS scenario_results_game_version_id_fkey`.execute(
    db,
  );

  // Drop unique constraint that uses game_version_id
  await db.schema
    .dropIndex("scenario_results_scenario_id_game_version_id_unique")
    .ifExists()
    .execute();

  // Drop the old game_version_id column
  await db.schema.alterTable("scenario_results").dropColumn("game_version_id").execute();

  // Add new composite FK: (game_id, game_version) -> (game_versions.game_id, game_versions.version)
  await sql`
    ALTER TABLE scenario_results 
    ADD CONSTRAINT scenario_results_game_version_fkey 
    FOREIGN KEY (game_id, game_version) 
    REFERENCES game_versions(game_id, version) 
    ON DELETE CASCADE
  `.execute(db);

  // Add new unique constraint using game_version instead of game_version_id
  await db.schema
    .createIndex("scenario_results_scenario_id_game_id_game_version_unique")
    .on("scenario_results")
    .columns(["scenario_id", "game_id", "game_version"])
    .unique()
    .execute();

  // Update index that used game_version_id
  await db.schema.dropIndex("idx_scenario_results_game_version").ifExists().execute();

  await db.schema
    .createIndex("idx_scenario_results_game_version")
    .on("scenario_results")
    .columns(["game_id", "game_version"])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Reverse scenario_results changes
  await db.schema.dropIndex("idx_scenario_results_game_version").ifExists().execute();
  await db.schema
    .dropIndex("scenario_results_scenario_id_game_id_game_version_unique")
    .ifExists()
    .execute();
  await sql`ALTER TABLE scenario_results DROP CONSTRAINT IF EXISTS scenario_results_game_version_fkey`.execute(
    db,
  );

  await db.schema.alterTable("scenario_results").addColumn("game_version_id", "integer").execute();

  await sql`
    UPDATE scenario_results sr
    SET game_version_id = gv.id
    FROM game_versions gv
    WHERE sr.game_id = gv.game_id AND sr.game_version = gv.version
  `.execute(db);

  await db.schema.alterTable("scenario_results").dropColumn("game_version").execute();
  await db.schema.alterTable("scenario_results").dropColumn("game_id").execute();

  // Reverse games.published_version changes
  await sql`ALTER TABLE games DROP CONSTRAINT IF EXISTS games_published_version_fkey`.execute(db);

  await sql`
    ALTER TABLE games 
    ADD CONSTRAINT games_published_version_fkey 
    FOREIGN KEY (published_version) 
    REFERENCES game_versions(id)
  `.execute(db);
}
