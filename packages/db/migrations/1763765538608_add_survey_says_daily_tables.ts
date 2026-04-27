import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Drop old Family Feud Daily tables (replaced by Survey Says Daily)
  await db.schema.dropTable("game_familyfeuddaily_submissions").ifExists().execute();
  await db.schema.dropTable("game_familyfeuddaily_questions").ifExists().execute();

  // Questions table for Survey Says Daily
  await db.schema
    .createTable("game_surveysaysdaily_questions")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("date", "text", (col) => col.notNull().unique())
    .addColumn("question", "text", (col) => col.notNull())
    .addColumn("answers", "jsonb", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Submissions table for Survey Says Daily
  await db.schema
    .createTable("game_surveysaysdaily_submissions")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("player_id", "text", (col) => col.notNull())
    .addColumn("answer_text", "text", (col) => col.notNull())
    .addColumn("question_id", "integer", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Index on submissions for efficient question lookups
  await db.schema
    .createIndex("idx_surveysays_submissions_question")
    .on("game_surveysaysdaily_submissions")
    .column("question_id")
    .execute();

  // Index on questions for efficient date lookups
  await db.schema
    .createIndex("idx_surveysays_questions_date")
    .on("game_surveysaysdaily_questions")
    .column("date")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("game_surveysaysdaily_submissions").execute();
  await db.schema.dropTable("game_surveysaysdaily_questions").execute();

  // Recreate Family Feud Daily tables
  await db.schema
    .createTable("game_familyfeuddaily_questions")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("date", "text", (col) => col.notNull().unique())
    .addColumn("question", "text", (col) => col.notNull())
    .addColumn("answers", "jsonb", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createTable("game_familyfeuddaily_submissions")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("player_id", "text", (col) => col.notNull())
    .addColumn("answer_text", "text", (col) => col.notNull())
    .addColumn("question_id", "integer", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("idx_submissions_question")
    .on("game_familyfeuddaily_submissions")
    .column("question_id")
    .execute();

  await db.schema
    .createIndex("idx_questions_date")
    .on("game_familyfeuddaily_questions")
    .column("date")
    .execute();
}
