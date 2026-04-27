import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Create lobby status enum
  await db.schema.createType("lobby_status_enum").asEnum(["waiting", "ready"]).execute();

  // Create lobbies table (for player orchestration)
  await db.schema
    .createTable("lobbies")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("creator_user_id", "varchar(255)", (col) => col.notNull())
    .addColumn("name", "varchar(255)")
    .addColumn("password", "varchar(16)", (col) => col.notNull())
    .addColumn("status", sql`lobby_status_enum`, (col) => col.notNull().defaultTo("waiting"))
    .addColumn("max_players", "integer", (col) => col.notNull())
    .addColumn("min_players", "integer", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Add match_id reference to lobbies (lobby references match it creates)
  await db.schema
    .alterTable("lobbies")
    .addColumn("match_id", "integer", (col) =>
      col.references("matches.id").onDelete("set null").unique(),
    )
    .execute();

  // Rename match_players to lobby_players and update structure
  await sql`ALTER TABLE match_players RENAME TO lobby_players`.execute(db);

  // Update lobby_players table structure - rename match_id to lobby_id
  await db.schema.alterTable("lobby_players").renameColumn("match_id", "lobby_id").execute();

  // Update lobby_players columns - rename player_id to player_slot and update user_id type
  await db.schema.alterTable("lobby_players").renameColumn("player_id", "player_slot").execute();
  await db.schema.alterTable("lobby_players").dropColumn("user_id").execute();
  await db.schema.alterTable("lobby_players").addColumn("user_id", "varchar(255)").execute();

  // Add is_ready column to lobby_players
  await db.schema
    .alterTable("lobby_players")
    .addColumn("is_ready", "boolean", (col) => col.notNull().defaultTo(false))
    .execute();

  // Update lobby_players - rename created_at to joined_at
  await db.schema.alterTable("lobby_players").renameColumn("created_at", "joined_at").execute();

  // Drop old match_players indexes and constraints
  await db.schema.dropIndex("match_players_match_id_idx").ifExists().execute();
  await db.schema.dropIndex("match_players_match_player_unique").ifExists().execute();
  await sql`ALTER TABLE lobby_players DROP CONSTRAINT IF EXISTS match_players_match_id_fkey`.execute(
    db,
  );

  // Clean up existing data - delete all lobby_players, game_snapshots, and matches since the old data is incompatible
  await sql`DELETE FROM lobby_players`.execute(db);
  await sql`DELETE FROM game_snapshots`.execute(db);
  await sql`DELETE FROM matches`.execute(db);

  // Add new foreign key constraint for lobby_players
  await db.schema
    .alterTable("lobby_players")
    .addForeignKeyConstraint("lobby_players_lobby_id_fkey", ["lobby_id"], "lobbies", ["id"])
    .onDelete("cascade")
    .execute();

  // Add foreign key for user_id in lobby_players
  await db.schema
    .alterTable("lobby_players")
    .addForeignKeyConstraint("match_players_user_id_fkey", ["user_id"], "user", ["id"])
    .onDelete("cascade")
    .execute();

  // Create lobby indexes
  await db.schema.createIndex("lobbies_game_id_idx").on("lobbies").column("game_id").execute();
  await db.schema
    .createIndex("lobbies_creator_idx")
    .on("lobbies")
    .column("creator_user_id")
    .execute();
  await db.schema.createIndex("lobbies_status_idx").on("lobbies").column("status").execute();
  await db.schema.createIndex("lobbies_match_id_idx").on("lobbies").column("match_id").execute();

  // Create lobby_players indexes
  await db.schema
    .createIndex("lobby_players_lobby_id_idx")
    .on("lobby_players")
    .column("lobby_id")
    .execute();
  await db.schema
    .createIndex("lobby_players_user_id_idx")
    .on("lobby_players")
    .column("user_id")
    .execute();
  await db.schema
    .createIndex("lobby_players_lobby_slot_unique")
    .on("lobby_players")
    .columns(["lobby_id", "player_slot"])
    .unique()
    .execute();

  // Add update trigger for lobbies
  await sql`CREATE TRIGGER update_lobbies_updated_at BEFORE UPDATE ON lobbies FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop lobby trigger
  await sql`DROP TRIGGER IF EXISTS update_lobbies_updated_at ON lobbies`.execute(db);

  // Drop lobby indexes
  await db.schema.dropIndex("lobby_players_lobby_slot_unique").ifExists().execute();
  await db.schema.dropIndex("lobby_players_user_id_idx").ifExists().execute();
  await db.schema.dropIndex("lobby_players_lobby_id_idx").ifExists().execute();
  await db.schema.dropIndex("lobbies_match_id_idx").ifExists().execute();
  await db.schema.dropIndex("lobbies_status_idx").ifExists().execute();
  await db.schema.dropIndex("lobbies_creator_idx").ifExists().execute();
  await db.schema.dropIndex("lobbies_game_id_idx").ifExists().execute();

  // Drop lobby_players foreign key constraints
  await db.schema
    .alterTable("lobby_players")
    .dropConstraint("match_players_user_id_fkey")
    .ifExists()
    .execute();
  await db.schema
    .alterTable("lobby_players")
    .dropConstraint("lobby_players_lobby_id_fkey")
    .ifExists()
    .execute();

  // Revert lobby_players table structure back to match_players
  await db.schema.alterTable("lobby_players").renameColumn("joined_at", "created_at").execute();
  await db.schema.alterTable("lobby_players").dropColumn("is_ready").execute();
  await db.schema.alterTable("lobby_players").dropColumn("user_id").execute();
  await db.schema.alterTable("lobby_players").addColumn("user_id", "integer").execute();
  await db.schema.alterTable("lobby_players").renameColumn("player_slot", "player_id").execute();
  await db.schema.alterTable("lobby_players").renameColumn("lobby_id", "match_id").execute();

  // Rename table back to match_players
  await sql`ALTER TABLE lobby_players RENAME TO match_players`.execute(db);

  // Restore original match_players foreign key and indexes
  await db.schema
    .alterTable("match_players")
    .addForeignKeyConstraint("match_players_match_id_fkey", ["match_id"], "matches", ["id"])
    .onDelete("cascade")
    .execute();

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

  // Drop lobby tables
  await db.schema.dropTable("lobbies").ifExists().cascade().execute();

  // Drop lobby status enum
  await sql`DROP TYPE IF EXISTS lobby_status_enum`.execute(db);
}
