import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.createType("version_status").asEnum(["draft", "built"]).execute();

  await db.schema
    .alterTable("game_versions")
    .addColumn("summary", "text")
    .addColumn("forked_from_version", "integer")
    .addColumn("ancestor_game_version_ids", "jsonb")
    .addColumn("version_status", sql`version_status`, (col) => col.notNull().defaultTo("draft"))
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("game_versions")
    .dropColumn("summary")
    .dropColumn("forked_from_version")
    .dropColumn("ancestor_game_version_ids")
    .dropColumn("version_status")
    .execute();

  await sql`DROP TYPE IF EXISTS version_status`.execute(db);
}
