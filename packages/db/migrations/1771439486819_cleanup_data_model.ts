import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // --- Phase 1: Remove vestigial columns from games ---
  await db.schema.alterTable("games").dropColumn("game_type").execute();
  await db.schema.alterTable("games").dropColumn("tags").execute();
  await db.schema.alterTable("games").dropColumn("complexity_rating").execute();
  await db.schema.alterTable("games").dropColumn("featured_score").execute();

  // --- Phase 2: Consolidate manifest columns into single JSONB ---
  await db.schema.alterTable("games").addColumn("manifest", "jsonb").execute();

  await db
    .updateTable("games")
    .set({
      manifest: sql`jsonb_build_object(
        'name', title,
        'minPlayers', min_players,
        'maxPlayers', max_players,
        'leaderboardMode', COALESCE(leaderboard_mode, 'none'),
        'playStyle', COALESCE(play_style::text, 'standard'),
        'description', game_description
      )`,
    })
    .execute();

  await db.schema
    .alterTable("games")
    .alterColumn("manifest", (col) => col.setNotNull())
    .execute();

  await db.schema.alterTable("games").dropColumn("min_players").execute();
  await db.schema.alterTable("games").dropColumn("max_players").execute();
  await db.schema.alterTable("games").dropColumn("leaderboard_mode").execute();
  await db.schema.alterTable("games").dropColumn("play_style").execute();
  await db.schema.alterTable("games").dropColumn("game_description").execute();

  // --- Phase 3: Drop Forge-specific columns and tables ---
  await db.schema.alterTable("game_versions").dropColumn("code").execute();
  await db.schema.alterTable("game_versions").dropColumn("tests").execute();
  await db.schema.alterTable("game_versions").dropColumn("state_tree_yaml").execute();
  await db.schema.alterTable("game_versions").dropColumn("requirements").execute();
  await db.schema.alterTable("game_versions").dropColumn("test_results").execute();

  await db.schema.dropTable("game_nodes").ifExists().execute();

  // --- Phase 4: Rename description → subtitle ---
  await db.schema.alterTable("games").renameColumn("description", "subtitle").execute();
  await db.schema
    .alterTable("games")
    .alterColumn("subtitle", (col) => col.setDefault(""))
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // --- Reverse Phase 4: Rename subtitle → description ---
  await db.schema.alterTable("games").renameColumn("subtitle", "description").execute();
  await db.schema
    .alterTable("games")
    .alterColumn("description", (col) => col.dropDefault())
    .execute();

  // --- Reverse Phase 3: Re-create Forge columns and tables ---
  await db.schema
    .createTable("game_nodes")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_version_id", "integer", (col) =>
      col.notNull().references("game_versions.id").onDelete("cascade"),
    )
    .addColumn("node_name", "text", (col) => col.notNull())
    .addColumn("implementation", "text", (col) => col.notNull())
    .addColumn("test_code", "text")
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(sql`NOW()`))
    .addColumn("updated_at", "timestamptz", (col) => col.notNull().defaultTo(sql`NOW()`))
    .execute();

  await db.schema
    .alterTable("game_versions")
    .addColumn("code", "text", (col) => col.notNull().defaultTo(""))
    .execute();
  await db.schema.alterTable("game_versions").addColumn("tests", "text").execute();
  await db.schema.alterTable("game_versions").addColumn("state_tree_yaml", "text").execute();
  await db.schema.alterTable("game_versions").addColumn("requirements", "jsonb").execute();
  await db.schema.alterTable("game_versions").addColumn("test_results", "jsonb").execute();

  // --- Reverse Phase 2: Restore decomposed manifest columns ---
  await db.schema
    .alterTable("games")
    .addColumn("min_players", "integer", (col) => col.notNull().defaultTo(2))
    .execute();

  await db.schema
    .alterTable("games")
    .addColumn("max_players", "integer", (col) => col.notNull().defaultTo(8))
    .execute();

  await db.schema
    .alterTable("games")
    .addColumn("leaderboard_mode", "varchar(20)", (col) => col.defaultTo("none").notNull())
    .execute();

  await db.schema
    .alterTable("games")
    .addCheckConstraint(
      "games_leaderboard_mode_check",
      sql`leaderboard_mode IN ('competitive', 'high_score', 'low_score', 'win_loss', 'none')`,
    )
    .execute();

  await db.schema
    .alterTable("games")
    .addColumn("play_style", sql`play_style_enum`, (col) => col.notNull().defaultTo("standard"))
    .execute();

  await db.schema.alterTable("games").addColumn("game_description", "jsonb").execute();

  await db
    .updateTable("games")
    .set({
      min_players: sql`COALESCE((manifest->>'minPlayers')::integer, 2)`,
      max_players: sql`COALESCE((manifest->>'maxPlayers')::integer, 8)`,
      leaderboard_mode: sql`COALESCE(manifest->>'leaderboardMode', 'none')`,
      play_style: sql`COALESCE(manifest->>'playStyle', 'standard')::play_style_enum`,
      game_description: sql`manifest->'description'`,
    })
    .execute();

  await db.schema.alterTable("games").dropColumn("manifest").execute();

  // --- Reverse Phase 1: Restore vestigial columns ---
  await db.schema.alterTable("games").addColumn("game_type", "varchar(100)").execute();

  await db.schema
    .alterTable("games")
    .addColumn("tags", sql`text[]`, (col) => col.defaultTo(sql`'{}'`))
    .execute();

  await db.schema
    .alterTable("games")
    .addColumn("complexity_rating", "integer", (col) =>
      col.check(sql`complexity_rating >= 1 AND complexity_rating <= 5`),
    )
    .execute();

  await db.schema.alterTable("games").addColumn("featured_score", "integer").execute();

  await db.schema
    .alterTable("games")
    .alterColumn("leaderboard_mode", (col) => col.setDefault("competitive"))
    .execute();
}
