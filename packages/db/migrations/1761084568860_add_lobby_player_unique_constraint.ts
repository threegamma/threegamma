import type { Kysely } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Add unique constraint on (lobby_id, user_id) to prevent duplicate joins
  await db.schema
    .alterTable("lobby_players")
    .addUniqueConstraint("lobby_players_lobby_user_unique", ["lobby_id", "user_id"])
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop the unique constraint
  await db.schema
    .alterTable("lobby_players")
    .dropConstraint("lobby_players_lobby_user_unique")
    .ifExists()
    .execute();
}
