import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add seeded boolean column to game_versions table
  await db.schema
    .alterTable("game_versions")
    .addColumn("seeded", "boolean", (col) => col.notNull().defaultTo(false))
    .execute();

  // Create index for performance when filtering by seeded status
  await db.schema
    .createIndex("game_versions_seeded_idx")
    .on("game_versions")
    .column("seeded")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop the index first
  await db.schema.dropIndex("game_versions_seeded_idx").execute();

  // Drop the seeded column
  await db.schema.alterTable("game_versions").dropColumn("seeded").execute();
}
