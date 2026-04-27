import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Drop legacy tables (CASCADE to handle foreign key constraints)
  await sql`DROP TABLE IF EXISTS scenario_results CASCADE`.execute(db);
  await sql`DROP TABLE IF EXISTS scenarios CASCADE`.execute(db);
  await sql`DROP TABLE IF EXISTS builder_modification_plans CASCADE`.execute(db);

  // Drop plan_id column from changesets (FK to builder_modification_plans was cascaded)
  await sql`ALTER TABLE changesets DROP COLUMN IF EXISTS plan_id`.execute(db);

  // Update existing forge/canvas rows to loom before altering enum
  await sql`UPDATE game_versions SET engine = 'loom' WHERE engine IN ('forge', 'canvas')`.execute(
    db,
  );

  // Recreate the enum with only 'loom'
  // PostgreSQL doesn't support removing values from enums directly,
  // so we need to: drop default, create new enum, update column, drop old enum, set new default
  await sql`ALTER TABLE game_versions ALTER COLUMN engine DROP DEFAULT`.execute(db);
  await sql`ALTER TYPE game_engine_type RENAME TO game_engine_type_old`.execute(db);
  await sql`CREATE TYPE game_engine_type AS ENUM ('loom')`.execute(db);
  await sql`ALTER TABLE game_versions ALTER COLUMN engine TYPE game_engine_type USING engine::text::game_engine_type`.execute(
    db,
  );
  await sql`DROP TYPE game_engine_type_old`.execute(db);
  await sql`ALTER TABLE game_versions ALTER COLUMN engine SET DEFAULT 'loom'`.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  // Restore enum with all values
  await sql`ALTER TYPE game_engine_type RENAME TO game_engine_type_old`.execute(db);
  await sql`CREATE TYPE game_engine_type AS ENUM ('forge', 'canvas', 'loom')`.execute(db);
  await sql`ALTER TABLE game_versions ALTER COLUMN engine TYPE game_engine_type USING engine::text::game_engine_type`.execute(
    db,
  );
  await sql`DROP TYPE game_engine_type_old`.execute(db);

  // Recreate tables (minimal schema for rollback)
  await db.schema
    .createTable("scenarios")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) => col.notNull())
    .addColumn("game_version", "integer", (col) => col.notNull())
    .addColumn("name", "text", (col) => col.notNull())
    .addColumn("content", "text", (col) => col.notNull())
    .addColumn("player_count", "integer", (col) => col.notNull())
    .addColumn("turn_count", "integer", (col) => col.notNull())
    .addColumn("created_at", "timestamptz", (col) => col.defaultTo(sql`now()`).notNull())
    .addColumn("updated_at", "timestamptz", (col) => col.defaultTo(sql`now()`).notNull())
    .addColumn("deleted_at", "timestamptz")
    .execute();

  await db.schema
    .createTable("scenario_results")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("scenario_id", "integer", (col) => col.notNull())
    .addColumn("game_id", "integer", (col) => col.notNull())
    .addColumn("game_version", "integer", (col) => col.notNull())
    .addColumn("executed_at", "timestamptz", (col) => col.defaultTo(sql`now()`).notNull())
    .addColumn("execution_duration_ms", "integer")
    .addColumn("success", "boolean", (col) => col.notNull())
    .addColumn("passed_assertions", "integer", (col) => col.notNull())
    .addColumn("failed_assertions", "integer", (col) => col.notNull())
    .addColumn("total_assertions", "integer", (col) => col.notNull())
    .addColumn("assertions", "jsonb", (col) => col.notNull())
    .addColumn("execution_errors", "jsonb", (col) => col.notNull())
    .addColumn("diagnostics", "jsonb", (col) => col.notNull())
    .execute();

  await db.schema
    .createTable("builder_modification_plans")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) => col.notNull())
    .addColumn("game_version_id", "integer", (col) => col.notNull())
    .addColumn("change_description", "text", (col) => col.notNull())
    .addColumn("plan_summary", "text", (col) => col.notNull())
    .addColumn("todo_list", "text", (col) => col.notNull())
    .addColumn("status", "text", (col) => col.notNull().defaultTo("pending_approval"))
    .addColumn("created_at", "timestamptz", (col) => col.defaultTo(sql`now()`).notNull())
    .addColumn("updated_at", "timestamptz", (col) => col.defaultTo(sql`now()`).notNull())
    .execute();
}
