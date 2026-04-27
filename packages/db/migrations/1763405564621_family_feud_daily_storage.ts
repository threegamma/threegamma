import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Questions table for Family Feud Daily
  await db.schema
    .createTable("game_familyfeuddaily_questions")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("date", "text", (col) => col.notNull().unique())
    .addColumn("question", "text", (col) => col.notNull())
    .addColumn("answers", "jsonb", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Submissions table for Family Feud Daily
  await db.schema
    .createTable("game_familyfeuddaily_submissions")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("player_id", "text", (col) => col.notNull())
    .addColumn("answer_text", "text", (col) => col.notNull())
    .addColumn("question_id", "integer", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Index on submissions for efficient question lookups
  await db.schema
    .createIndex("idx_submissions_question")
    .on("game_familyfeuddaily_submissions")
    .column("question_id")
    .execute();

  // Index on questions for efficient date lookups
  await db.schema
    .createIndex("idx_questions_date")
    .on("game_familyfeuddaily_questions")
    .column("date")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("game_familyfeuddaily_submissions").execute();
  await db.schema.dropTable("game_familyfeuddaily_questions").execute();
}
