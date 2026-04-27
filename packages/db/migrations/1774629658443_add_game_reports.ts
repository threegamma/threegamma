import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("game_reports")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("reporter_user_id", "text", (col) => col.notNull())
    .addColumn("game_id", "integer")
    .addColumn("match_id", "integer")
    .addColumn("reason", "text", (col) => col.notNull())
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(db.fn("now", [])))
    .execute();

  await db.schema
    .createIndex("game_reports_reporter_user_id_idx")
    .on("game_reports")
    .column("reporter_user_id")
    .execute();

  await db.schema
    .createIndex("game_reports_game_id_idx")
    .on("game_reports")
    .column("game_id")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("game_reports").execute();
}
