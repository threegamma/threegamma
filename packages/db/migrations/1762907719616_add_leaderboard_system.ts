import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add leaderboard_mode column to games table
  await db.schema
    .alterTable("games")
    .addColumn("leaderboard_mode", "varchar(20)", (col) => col.defaultTo("competitive").notNull())
    .execute();

  // Add check constraint for valid leaderboard modes
  await sql`
    ALTER TABLE games 
    ADD CONSTRAINT games_leaderboard_mode_check 
    CHECK (leaderboard_mode IN ('competitive', 'high_score', 'win_loss', 'none'))
  `.execute(db);

  // Create match_results table
  await db.schema
    .createTable("match_results")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("match_id", "integer", (col) =>
      col.notNull().references("matches.id").onDelete("cascade"),
    )
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("user_id", "varchar(255)", (col) => col.references("user.id").onDelete("cascade"))
    .addColumn("player_slot", "integer", (col) => col.notNull())
    .addColumn("is_bot", "boolean", (col) => col.notNull().defaultTo(false))
    .addColumn("outcome", "varchar(20)", (col) => col.notNull())
    .addColumn("score", "numeric")
    .addColumn("placement", "integer")
    .addColumn("metadata", "jsonb")
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Add check constraint for valid outcomes
  await sql`
    ALTER TABLE match_results 
    ADD CONSTRAINT match_results_outcome_check 
    CHECK (outcome IN ('win', 'loss', 'draw', 'complete', 'eliminated', 'quit'))
  `.execute(db);

  // Add unique constraint for match_id + player_slot
  await db.schema
    .alterTable("match_results")
    .addUniqueConstraint("unique_match_player", ["match_id", "player_slot"])
    .execute();

  // Create indexes for match_results
  await db.schema
    .createIndex("idx_match_results_user_game")
    .on("match_results")
    .columns(["user_id", "game_id"])
    .where(sql.ref("user_id"), "is not", null)
    .execute();

  await db.schema
    .createIndex("idx_match_results_game")
    .on("match_results")
    .column("game_id")
    .execute();

  await db.schema
    .createIndex("idx_match_results_created")
    .on("match_results")
    .column("created_at")
    .execute();

  await db.schema
    .createIndex("idx_match_results_outcome")
    .on("match_results")
    .column("outcome")
    .execute();

  await db.schema
    .createIndex("idx_match_results_score")
    .on("match_results")
    .column("score")
    .where(sql.ref("score"), "is not", null)
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop match_results table (indexes will be dropped automatically)
  await db.schema.dropTable("match_results").execute();

  // Remove leaderboard_mode column from games table
  await db.schema.alterTable("games").dropColumn("leaderboard_mode").execute();
}
