import type { Kysely } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Add layout column to game_versions table
  await db.schema.alterTable("game_versions").addColumn("layout", "jsonb").execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Remove layout column from game_versions table
  await db.schema.alterTable("game_versions").dropColumn("layout").execute();
}
