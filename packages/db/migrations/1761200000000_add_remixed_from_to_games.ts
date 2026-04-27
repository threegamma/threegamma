import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add remixed_from_game_id column to track which game this was remixed from
  await db.schema
    .alterTable("games")
    .addColumn("remixed_from_game_id", "integer", (col) =>
      col.references("games.id").onDelete("set null"),
    )
    .execute();

  // Add index for faster lookups of remixed games
  await db.schema
    .createIndex("games_remixed_from_game_id_idx")
    .on("games")
    .column("remixed_from_game_id")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropIndex("games_remixed_from_game_id_idx").execute();
  await db.schema.alterTable("games").dropColumn("remixed_from_game_id").execute();
}
