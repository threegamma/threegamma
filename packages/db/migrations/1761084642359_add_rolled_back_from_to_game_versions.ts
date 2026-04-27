import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add rolled_back_from column to track when a version is created via rollback
  // This column stores the version number that this version was rolled back from
  await db.schema
    .alterTable("game_versions")
    .addColumn("rolled_back_from", "integer", (col) => col.defaultTo(null))
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("game_versions").dropColumn("rolled_back_from").execute();
}
