import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Create enum type for engine types
  await db.schema.createType("game_engine_type").asEnum(["codegen", "state-tree"]).execute();

  // Add engine column to game_versions table to track which engine type to use for simulation
  await db.schema
    .alterTable("game_versions")
    .addColumn("engine", sql`game_engine_type`, (col) => col.notNull().defaultTo("codegen"))
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Remove engine column from game_versions table
  await db.schema.alterTable("game_versions").dropColumn("engine").execute();

  // Drop the enum type
  await sql`DROP TYPE IF EXISTS game_engine_type`.execute(db);
}
