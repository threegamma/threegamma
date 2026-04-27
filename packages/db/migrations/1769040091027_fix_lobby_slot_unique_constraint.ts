import type { Kysely } from "kysely";
import { sql } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  // Drop the existing unique index that doesn't account for soft-deleted players
  await db.schema.dropIndex("lobby_players_lobby_slot_unique").ifExists().execute();

  // Create a partial unique index that only applies to active players (where left_at IS NULL)
  // This allows the same slot number to exist for soft-deleted records
  await sql`
    CREATE UNIQUE INDEX lobby_players_lobby_slot_unique 
    ON lobby_players (lobby_id, player_slot) 
    WHERE left_at IS NULL
  `.execute(db);
}

export async function down(db: Kysely<unknown>): Promise<void> {
  // Drop the partial unique index
  await db.schema.dropIndex("lobby_players_lobby_slot_unique").ifExists().execute();

  // Recreate the original non-partial unique index
  await db.schema
    .createIndex("lobby_players_lobby_slot_unique")
    .on("lobby_players")
    .columns(["lobby_id", "player_slot"])
    .unique()
    .execute();
}
