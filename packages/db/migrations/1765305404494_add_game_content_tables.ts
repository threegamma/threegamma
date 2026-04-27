import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Create schema_type enum
  await db.schema.createType("content_schema_type").asEnum(["card_deck", "challenge"]).execute();

  // Create game_content table
  await db.schema
    .createTable("game_content")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_slug", "text", (col) => col.notNull())
    .addColumn("schema_type", sql`content_schema_type`, (col) => col.notNull())
    .addColumn("schema_version", "integer", (col) => col.notNull().defaultTo(1))
    .addColumn("date", "text") // NULL for static content, date string for daily
    .addColumn("content", "jsonb", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Unique index for daily games: one content per game per date
  await sql`CREATE UNIQUE INDEX idx_game_content_daily_unique 
    ON game_content (game_slug, date) 
    WHERE date IS NOT NULL`.execute(db);

  // Unique index for static games: one content per game (where date IS NULL)
  await sql`CREATE UNIQUE INDEX idx_game_content_static_unique 
    ON game_content (game_slug) 
    WHERE date IS NULL`.execute(db);

  // General lookup index
  await db.schema
    .createIndex("idx_game_content_lookup")
    .on("game_content")
    .columns(["game_slug", "schema_type"])
    .execute();

  // GIN index for JSONB queries
  await sql`CREATE INDEX idx_game_content_jsonb ON game_content USING GIN (content)`.execute(db);

  // Create game_submissions table
  await db.schema
    .createTable("game_submissions")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_slug", "text", (col) => col.notNull())
    .addColumn("user_id", "text", (col) => col.notNull())
    .addColumn("target_date", "text", (col) => col.notNull())
    .addColumn("content", "jsonb", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Unique constraint: one submission per user per game per date
  await db.schema
    .createIndex("idx_game_submissions_unique")
    .on("game_submissions")
    .columns(["game_slug", "user_id", "target_date"])
    .unique()
    .execute();

  // Index for querying all submissions for a game on a date
  await db.schema
    .createIndex("idx_game_submissions_game_date")
    .on("game_submissions")
    .columns(["game_slug", "target_date"])
    .execute();

  // Index for querying a user's submissions
  await db.schema
    .createIndex("idx_game_submissions_user")
    .on("game_submissions")
    .columns(["user_id", "game_slug"])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("game_submissions").execute();
  await db.schema.dropTable("game_content").execute();
  await sql`DROP TYPE IF EXISTS content_schema_type`.execute(db);
}
