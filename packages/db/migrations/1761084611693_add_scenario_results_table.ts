import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Create scenario_results table
  await db.schema
    .createTable("scenario_results")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("scenario_id", "integer", (col) =>
      col.notNull().references("scenarios.id").onDelete("cascade"),
    )
    .addColumn("game_version_id", "integer", (col) =>
      col.notNull().references("game_versions.id").onDelete("cascade"),
    )
    .addColumn("executed_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("execution_duration_ms", "integer")
    .addColumn("success", "boolean", (col) => col.notNull())
    .addColumn("passed_assertions", "integer", (col) => col.notNull())
    .addColumn("failed_assertions", "integer", (col) => col.notNull())
    .addColumn("total_assertions", "integer", (col) => col.notNull())
    .addColumn("assertions", "jsonb", (col) => col.notNull())
    .addColumn("execution_errors", "jsonb", (col) => col.notNull().defaultTo("[]"))
    .addColumn("diagnostics", "jsonb", (col) => col.notNull().defaultTo("[]"))
    .execute();

  // Add unique index - one result per scenario per game version
  await db.schema
    .createIndex("scenario_results_scenario_id_game_version_id_unique")
    .on("scenario_results")
    .columns(["scenario_id", "game_version_id"])
    .unique()
    .execute();

  // Add indexes for queries
  await db.schema
    .createIndex("idx_scenario_results_scenario")
    .on("scenario_results")
    .column("scenario_id")
    .execute();

  await db.schema
    .createIndex("idx_scenario_results_game_version")
    .on("scenario_results")
    .column("game_version_id")
    .execute();

  await db.schema
    .createIndex("idx_scenario_results_success")
    .on("scenario_results")
    .column("success")
    .execute();

  await db.schema
    .createIndex("idx_scenario_results_executed")
    .on("scenario_results")
    .column("executed_at")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop indexes
  await db.schema.dropIndex("idx_scenario_results_executed").ifExists().execute();
  await db.schema.dropIndex("idx_scenario_results_success").ifExists().execute();
  await db.schema.dropIndex("idx_scenario_results_game_version").ifExists().execute();
  await db.schema.dropIndex("idx_scenario_results_scenario").ifExists().execute();
  await db.schema
    .dropIndex("scenario_results_scenario_id_game_version_id_unique")
    .ifExists()
    .execute();

  // Drop table
  await db.schema.dropTable("scenario_results").ifExists().execute();
}
