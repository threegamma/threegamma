import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Create chat_messages table
  await db.schema
    .createTable("chat_messages")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("match_id", "integer", (col) =>
      col.notNull().references("matches.id").onDelete("cascade"),
    )
    .addColumn("user_id", "varchar(255)", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addColumn("player_id", "integer", (col) => col.notNull())
    .addColumn("message", "text", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Create indexes for efficient queries
  await db.schema
    .createIndex("chat_messages_match_id_idx")
    .on("chat_messages")
    .column("match_id")
    .execute();

  await db.schema
    .createIndex("chat_messages_user_id_idx")
    .on("chat_messages")
    .column("user_id")
    .execute();

  await db.schema
    .createIndex("chat_messages_match_created_idx")
    .on("chat_messages")
    .columns(["match_id", "created_at"])
    .execute();

  // Add update trigger for chat_messages
  await sql`CREATE TRIGGER update_chat_messages_updated_at BEFORE UPDATE ON chat_messages FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop trigger
  await sql`DROP TRIGGER IF EXISTS update_chat_messages_updated_at ON chat_messages`.execute(db);

  // Drop indexes
  await db.schema.dropIndex("chat_messages_match_created_idx").ifExists().execute();
  await db.schema.dropIndex("chat_messages_user_id_idx").ifExists().execute();
  await db.schema.dropIndex("chat_messages_match_id_idx").ifExists().execute();

  // Drop table
  await db.schema.dropTable("chat_messages").ifExists().execute();
}
