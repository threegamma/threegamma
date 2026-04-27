import type { Kysely } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Add requirements and test_results columns to game_versions
  await db.schema.alterTable("game_versions").addColumn("requirements", "jsonb").execute();

  await db.schema.alterTable("game_versions").addColumn("test_results", "jsonb").execute();

  // Create indexes for efficient querying
  await db.schema
    .createIndex("idx_game_versions_test_success")
    .on("game_versions")
    .using("gin")
    .column("test_results")
    .execute();

  await db.schema
    .createIndex("idx_game_versions_requirements_categories")
    .on("game_versions")
    .using("gin")
    .column("requirements")
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop indexes first
  await db.schema.dropIndex("idx_game_versions_requirements_categories").execute();

  await db.schema.dropIndex("idx_game_versions_test_success").execute();

  // Drop columns
  await db.schema.alterTable("game_versions").dropColumn("test_results").execute();

  await db.schema.alterTable("game_versions").dropColumn("requirements").execute();
}
