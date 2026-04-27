import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Enable UUID generation for future use
  await sql`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`.execute(db);

  // Games table
  await db.schema
    .createTable("games")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("slug", "varchar(255)", (col) => col.notNull().unique())
    .addColumn("title", "varchar(255)", (col) => col.notNull())
    .addColumn("description", "text", (col) => col.notNull())
    .addColumn("min_players", "integer", (col) => col.notNull())
    .addColumn("max_players", "integer", (col) => col.notNull())
    .addColumn("estimated_duration_minutes", "integer")
    .addColumn("complexity_rating", "integer", (col) =>
      col.check(sql`complexity_rating >= 1 AND complexity_rating <= 5`),
    )
    .addColumn("game_type", "varchar(100)")
    .addColumn("tags", sql`text[]`, (col) => col.defaultTo(sql`'{}'`))
    .addColumn("published_version", "integer")
    .addColumn("status", "varchar(50)", (col) =>
      col
        .notNull()
        .defaultTo("creating_rulebook")
        .check(
          sql`status IN ('creating_rulebook', 'generating', 'draft', 'published', 'generation_failed')`,
        ),
    )
    .addColumn("evaluation", "boolean", (col) => col.notNull().defaultTo(false))
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Game versions table
  await db.schema
    .createTable("game_versions")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("version", "integer", (col) => col.notNull().defaultTo(1))
    .addColumn("code", "text", (col) => col.notNull())
    .addColumn("tests", "text")
    .addColumn("is_active", "boolean", (col) => col.notNull().defaultTo(true))
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Add foreign key constraint for published_version
  await db.schema
    .alterTable("games")
    .addForeignKeyConstraint(
      "games_published_version_fkey",
      ["published_version"],
      "game_versions",
      ["id"],
    )
    .execute();

  // Add constraint to ensure status consistency with published_version
  await db.schema
    .alterTable("games")
    .addCheckConstraint(
      "games_status_consistency_check",
      sql`
        (status = 'published' AND published_version IS NOT NULL) OR
        (status != 'published' AND (published_version IS NULL OR status = 'draft'))
      `,
    )
    .execute();

  // Game assets table
  await db.schema
    .createTable("game_assets")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("asset_type", "varchar(50)", (col) => col.notNull())
    .addColumn("name", "varchar(255)", (col) => col.notNull())
    .addColumn("data", "jsonb", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Matches table
  await db.schema
    .createTable("matches")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_version_id", "integer", (col) =>
      col.notNull().references("game_versions.id").onDelete("cascade"),
    )
    .addColumn("status", "varchar(20)", (col) => col.notNull().defaultTo("waiting"))
    .addColumn("player_count", "integer", (col) => col.notNull())
    .addColumn("game_state", "jsonb", (col) => col.defaultTo(sql`'{}'`))
    .addColumn("winner_id", "integer")
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("completed_at", "timestamp")
    .execute();

  // Game snapshots table
  await db.schema
    .createTable("game_snapshots")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("match_id", "integer", (col) =>
      col.notNull().references("matches.id").onDelete("cascade"),
    )
    .addColumn("player_id", "integer")
    .addColumn("trigger", "varchar(50)", (col) => col.notNull())
    .addColumn("snapshot_data", "jsonb", (col) => col.notNull())
    .addColumn("metadata", "jsonb", (col) => col.defaultTo(sql`'{}'`))
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Conversations table
  await db.schema
    .createTable("conversations")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) => col.references("games.id").onDelete("set null"))
    .addColumn("rulebook_content", "text", (col) => col.defaultTo(""))
    .addColumn("status", "varchar(50)", (col) => col.notNull().defaultTo("active"))
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Messages table
  await db.schema
    .createTable("messages")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("conversation_id", "integer", (col) =>
      col.notNull().references("conversations.id").onDelete("cascade"),
    )
    .addColumn("role", "varchar(20)", (col) =>
      col.notNull().check(sql`role IN ('user', 'assistant', 'system')`),
    )
    .addColumn("content", "text", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Jobs table
  await db.schema
    .createTable("jobs")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("external_id", "text", (col) => col.unique())
    .addColumn("type", "text", (col) => col.notNull())
    .addColumn("status", "text", (col) => col.notNull().defaultTo("pending"))
    .addColumn("game_id", "integer", (col) => col.references("games.id").onDelete("set null"))
    .addColumn("current_step", "text")
    .addColumn("total_steps", "integer", (col) => col.defaultTo(4))
    .addColumn("completed_steps", "integer", (col) => col.defaultTo(0))
    .addColumn("result", "jsonb")
    .addColumn("error", "text")
    .addColumn("progress", "real", (col) => col.defaultTo(0))
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("completed_at", "timestamp")
    .execute();

  // Create player type enum
  await db.schema.createType("player_type_enum").asEnum(["human", "bot"]).execute();

  // Match players table
  await db.schema
    .createTable("match_players")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("match_id", "integer", (col) =>
      col.notNull().references("matches.id").onDelete("cascade"),
    )
    .addColumn("player_id", "integer", (col) => col.notNull())
    .addColumn("player_type", sql`player_type_enum`, (col) => col.notNull())
    .addColumn("user_id", "integer")
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Create indexes

  // Games indexes
  await db.schema.createIndex("games_slug_idx").on("games").column("slug").execute();
  await db.schema.createIndex("games_evaluation_idx").on("games").column("evaluation").execute();

  // Game versions indexes
  await db.schema
    .createIndex("game_versions_game_id_idx")
    .on("game_versions")
    .column("game_id")
    .execute();
  await db.schema
    .createIndex("game_versions_game_id_version_unique")
    .on("game_versions")
    .columns(["game_id", "version"])
    .unique()
    .execute();

  // Game assets indexes
  await db.schema
    .createIndex("game_assets_game_id_type_idx")
    .on("game_assets")
    .columns(["game_id", "asset_type"])
    .execute();

  // Matches indexes
  await db.schema
    .createIndex("matches_game_version_id_idx")
    .on("matches")
    .column("game_version_id")
    .execute();
  await db.schema.createIndex("matches_status_idx").on("matches").column("status").execute();

  // Game snapshots indexes
  await db.schema
    .createIndex("game_snapshots_match_id_idx")
    .on("game_snapshots")
    .column("match_id")
    .execute();
  await db.schema
    .createIndex("game_snapshots_created_at_idx")
    .on("game_snapshots")
    .column("created_at")
    .execute();

  // Conversations indexes
  await db.schema
    .createIndex("conversations_game_id_idx")
    .on("conversations")
    .column("game_id")
    .execute();

  // Messages indexes
  await db.schema
    .createIndex("messages_conversation_id_idx")
    .on("messages")
    .column("conversation_id")
    .execute();
  await db.schema
    .createIndex("messages_created_at_idx")
    .on("messages")
    .column("created_at")
    .execute();

  // Jobs indexes
  await db.schema.createIndex("jobs_external_id_idx").on("jobs").column("external_id").execute();
  await db.schema.createIndex("jobs_game_id_idx").on("jobs").column("game_id").execute();
  await db.schema.createIndex("jobs_status_idx").on("jobs").column("status").execute();

  // Match players indexes
  await db.schema
    .createIndex("match_players_match_id_idx")
    .on("match_players")
    .column("match_id")
    .execute();
  await db.schema
    .createIndex("match_players_match_player_unique")
    .on("match_players")
    .columns(["match_id", "player_id"])
    .unique()
    .execute();

  // Update triggers for updated_at columns
  await sql`
    CREATE OR REPLACE FUNCTION update_updated_at_column()
    RETURNS TRIGGER AS $$
    BEGIN
        NEW.updated_at = now();
        RETURN NEW;
    END;
    $$ language 'plpgsql'
  `.execute(db);

  await sql`CREATE TRIGGER update_games_updated_at BEFORE UPDATE ON games FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
  await sql`CREATE TRIGGER update_game_versions_updated_at BEFORE UPDATE ON game_versions FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
  await sql`CREATE TRIGGER update_game_assets_updated_at BEFORE UPDATE ON game_assets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
  await sql`CREATE TRIGGER update_matches_updated_at BEFORE UPDATE ON matches FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
  await sql`CREATE TRIGGER update_conversations_updated_at BEFORE UPDATE ON conversations FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
  await sql`CREATE TRIGGER update_jobs_updated_at BEFORE UPDATE ON jobs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop triggers
  await sql`DROP TRIGGER IF EXISTS update_jobs_updated_at ON jobs`.execute(db);
  await sql`DROP TRIGGER IF EXISTS update_conversations_updated_at ON conversations`.execute(db);
  await sql`DROP TRIGGER IF EXISTS update_matches_updated_at ON matches`.execute(db);
  await sql`DROP TRIGGER IF EXISTS update_game_assets_updated_at ON game_assets`.execute(db);
  await sql`DROP TRIGGER IF EXISTS update_game_versions_updated_at ON game_versions`.execute(db);
  await sql`DROP TRIGGER IF EXISTS update_games_updated_at ON games`.execute(db);
  await sql`DROP FUNCTION IF EXISTS update_updated_at_column()`.execute(db);

  // Drop tables in reverse order with CASCADE to handle dependencies
  await db.schema.dropTable("match_players").ifExists().cascade().execute();
  await db.schema.dropTable("jobs").cascade().execute();
  await db.schema.dropTable("messages").cascade().execute();
  await db.schema.dropTable("conversations").cascade().execute();
  await db.schema.dropTable("game_snapshots").cascade().execute();
  await db.schema.dropTable("matches").cascade().execute();
  await db.schema.dropTable("game_assets").cascade().execute();
  await db.schema.dropTable("game_versions").cascade().execute();
  await db.schema.dropTable("games").cascade().execute();

  // Drop enum type if exists
  await sql`DROP TYPE IF EXISTS player_type_enum`.execute(db);
}
