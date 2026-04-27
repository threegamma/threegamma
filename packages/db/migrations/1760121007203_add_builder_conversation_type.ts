import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add 'builder' to conversation_type enum
  await sql`ALTER TYPE conversation_type ADD VALUE 'builder'`.execute(db);

  // Add new columns to messages table to support builder chat functionality
  await db.schema
    .alterTable("messages")
    .addColumn("user_id", "varchar(255)", (col) => col.references("user.id").onDelete("cascade"))
    .addColumn("message_type", sql`chat_message_type`, (col) => col.defaultTo("user"))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Create index for user_id
  await db.schema.createIndex("messages_user_id_idx").on("messages").column("user_id").execute();

  // Add update trigger for messages
  await sql`CREATE TRIGGER update_messages_updated_at BEFORE UPDATE ON messages FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop trigger
  await sql`DROP TRIGGER IF EXISTS update_messages_updated_at ON messages`.execute(db);

  // Drop index
  await db.schema.dropIndex("messages_user_id_idx").execute();

  // Drop columns
  await db.schema
    .alterTable("messages")
    .dropColumn("updated_at")
    .dropColumn("message_type")
    .dropColumn("user_id")
    .execute();

  // Note: Cannot remove 'builder' from conversation_type enum easily in PostgreSQL
  // This would require recreating the enum type, which is complex.
  // For development purposes, the enum value can stay without causing issues.
}
