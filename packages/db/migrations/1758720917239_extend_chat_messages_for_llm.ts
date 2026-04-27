import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Create enum for message types
  await db.schema
    .createType("chat_message_type")
    .asEnum(["user", "system", "llm_response"])
    .execute();

  // Add new columns to chat_messages table
  await db.schema
    .alterTable("chat_messages")
    .addColumn("message_type", sql`chat_message_type`, (col) => col.notNull().defaultTo("user"))
    .addColumn("parent_message_id", "integer", (col) =>
      col.references("chat_messages.id").onDelete("set null"),
    )
    .addColumn("metadata", "jsonb", (col) => col.defaultTo("{}"))
    .execute();

  // Create index on parent_message_id for efficient queries
  await db.schema
    .createIndex("idx_chat_messages_parent_message_id")
    .on("chat_messages")
    .column("parent_message_id")
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop index first
  await db.schema.dropIndex("idx_chat_messages_parent_message_id").execute();

  // Drop the columns
  await db.schema
    .alterTable("chat_messages")
    .dropColumn("message_type")
    .dropColumn("parent_message_id")
    .dropColumn("metadata")
    .execute();

  // Drop the enum type
  await sql`DROP TYPE IF EXISTS chat_message_type`.execute(db);
}
