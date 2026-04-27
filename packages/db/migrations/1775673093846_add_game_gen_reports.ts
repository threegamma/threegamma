import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("game_gen_reports")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("report", "text", (col) => col.notNull())
    .addColumn("metrics", "jsonb", (col) => col.notNull())
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(db.fn("now", [])))
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("game_gen_reports").execute();
}
