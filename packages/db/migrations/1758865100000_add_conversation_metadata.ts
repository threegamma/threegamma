import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add metadata column to conversations table
  await db.schema.alterTable("conversations").addColumn("metadata", "jsonb").execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop the metadata column
  await db.schema.alterTable("conversations").dropColumn("metadata").execute();
}
