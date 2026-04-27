import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add metadata column to messages table
  await db.schema.alterTable("messages").addColumn("metadata", "jsonb").execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Remove metadata column from messages table
  await db.schema.alterTable("messages").dropColumn("metadata").execute();
}
