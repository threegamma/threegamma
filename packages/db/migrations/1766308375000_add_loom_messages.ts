import type { Kysely } from "kysely";
import { sql } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  // Create enum for loom message roles
  await db.schema
    .createType("loom_message_role")
    .asEnum(["user", "assistant", "system", "tool"])
    .execute();

  // Create loom_messages table
  await db.schema
    .createTable("loom_messages")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("session_id", "integer", (col) =>
      col.notNull().references("conversations.id").onDelete("cascade"),
    )
    .addColumn("role", sql`loom_message_role`, (col) => col.notNull())
    .addColumn("content", "text", (col) => col.notNull())
    .addColumn("tool_name", "varchar(100)")
    .addColumn("tool_input", "jsonb")
    .addColumn("user_message", "text")
    .addColumn("metadata", "jsonb")
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Create index for efficient queries by session_id
  await db.schema
    .createIndex("loom_messages_session_id_idx")
    .on("loom_messages")
    .column("session_id")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("loom_messages").execute();
  await sql`DROP TYPE IF EXISTS loom_message_role`.execute(db);
}
