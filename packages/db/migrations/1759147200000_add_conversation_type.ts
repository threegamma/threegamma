import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Create enum type for conversation types
  await db.schema
    .createType("conversation_type")
    .asEnum(["rulebook", "general", "support", "feedback"])
    .execute();

  // Add type column to conversations table
  await db.schema
    .alterTable("conversations")
    .addColumn("type", sql`conversation_type`, (col) => col.notNull().defaultTo("rulebook"))
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop the column first
  await db.schema.alterTable("conversations").dropColumn("type").execute();

  // Then drop the enum type
  await sql`DROP TYPE IF EXISTS conversation_type`.execute(db);
}
