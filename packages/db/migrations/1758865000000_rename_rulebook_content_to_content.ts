import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Rename the column from rulebook_content to content
  await db.schema.alterTable("conversations").renameColumn("rulebook_content", "content").execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Rename back to rulebook_content
  await db.schema.alterTable("conversations").renameColumn("content", "rulebook_content").execute();
}
