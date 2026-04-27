import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add files column for multi-file games (Loom uses this instead of code)
  await db.schema.alterTable("game_versions").addColumn("files", "jsonb").execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("game_versions").dropColumn("files").execute();
}
