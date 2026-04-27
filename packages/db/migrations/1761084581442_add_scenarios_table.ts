import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add composite unique index to game_versions (required for scenarios FK constraint)
  await db.schema
    .createIndex("game_versions_game_id_version_unique")
    .on("game_versions")
    .columns(["game_id", "version"])
    .unique()
    .ifNotExists()
    .execute();

  // Create scenarios table
  await db.schema
    .createTable("scenarios")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("game_version", "integer", (col) => col.notNull())
    .addColumn("name", "text", (col) => col.notNull())
    .addColumn("content", "text", (col) => col.notNull())
    .addColumn("player_count", "integer", (col) => col.notNull())
    .addColumn("turn_count", "integer", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("deleted_at", "timestamp")
    .execute();

  // Add unique index - same scenario name can't exist twice in same game version
  await db.schema
    .createIndex("scenarios_game_id_game_version_name_unique")
    .on("scenarios")
    .columns(["game_id", "game_version", "name"])
    .unique()
    .execute();

  // Add index for fast lookups by game version
  await db.schema
    .createIndex("idx_scenarios_game_version")
    .on("scenarios")
    .columns(["game_id", "game_version"])
    .execute();

  // Add index for soft delete filtering
  await db.schema
    .createIndex("idx_scenarios_deleted_at")
    .on("scenarios")
    .column("deleted_at")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop indexes
  await db.schema.dropIndex("idx_scenarios_deleted_at").ifExists().execute();
  await db.schema.dropIndex("idx_scenarios_game_version").ifExists().execute();
  await db.schema.dropIndex("scenarios_game_id_game_version_name_unique").ifExists().execute();

  // Drop table
  await db.schema.dropTable("scenarios").ifExists().execute();

  // Drop game_versions unique index (only if no other tables depend on it)
  await db.schema.dropIndex("game_versions_game_id_version_unique").ifExists().execute();
}
