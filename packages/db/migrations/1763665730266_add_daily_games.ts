import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Create play_style enum type
  await db.schema.createType("play_style_enum").asEnum(["standard", "daily"]).execute();

  // Add play_style column to games table
  await db.schema
    .alterTable("games")
    .addColumn("play_style", sql`play_style_enum`, (col) => col.notNull().defaultTo("standard"))
    .execute();

  // Add game_parameters JSONB column to matches table
  await db.schema.alterTable("matches").addColumn("game_parameters", "jsonb").execute();

  // Add GIN index on game_parameters for efficient queries
  await db.schema
    .createIndex("idx_matches_game_parameters")
    .on("matches")
    .using("gin")
    .column("game_parameters")
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop index
  await db.schema.dropIndex("idx_matches_game_parameters").on("matches").execute();

  // Drop game_parameters column
  await db.schema.alterTable("matches").dropColumn("game_parameters").execute();

  // Drop play_style column
  await db.schema.alterTable("games").dropColumn("play_style").execute();

  // Drop enum type
  await sql`DROP TYPE IF EXISTS play_style_enum`.execute(db);
}
