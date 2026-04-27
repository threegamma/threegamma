import type { Kysely } from "kysely";
import { sql } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  // Create enum for feedback source
  await db.schema.createType("loom_feedback_source").asEnum(["user", "agent"]).execute();

  // Create loom_feedback table
  await db.schema
    .createTable("loom_feedback")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("session_id", "integer", (col) =>
      col.references("conversations.id").onDelete("set null"),
    )
    .addColumn("user_id", "text", (col) => col.notNull())
    .addColumn("source", sql`loom_feedback_source`, (col) => col.notNull())
    .addColumn("feedback_text", "text", (col) => col.notNull())
    .addColumn("title", "text")
    .addColumn("description", "text")
    .addColumn("game_id", "integer")
    .addColumn("match_id", "integer")
    .addColumn("match_state", "jsonb")
    .addColumn("renderer", "varchar(20)")
    .addColumn("view_mode", "varchar(20)")
    .addColumn("slack_message_ts", "text")
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Index for querying by user
  await db.schema
    .createIndex("loom_feedback_user_id_idx")
    .on("loom_feedback")
    .column("user_id")
    .execute();

  // Index for querying by session
  await db.schema
    .createIndex("loom_feedback_session_id_idx")
    .on("loom_feedback")
    .column("session_id")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropTable("loom_feedback").execute();
  await sql`DROP TYPE IF EXISTS loom_feedback_source`.execute(db);
}
