import type { Kysely } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Add rulebook column to games table
  await db.schema
    .alterTable("games")
    .addColumn("rulebook", "text", (col) => col.notNull().defaultTo(""))
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Remove rulebook column from games table
  await db.schema.alterTable("games").dropColumn("rulebook").execute();
}
