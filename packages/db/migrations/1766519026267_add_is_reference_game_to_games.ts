import type { Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("games")
    .addColumn("is_reference_game", "boolean", (col) => col.notNull().defaultTo(false))
    .execute();

  await db.schema
    .createIndex("games_is_reference_game_idx")
    .on("games")
    .column("is_reference_game")
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema.dropIndex("games_is_reference_game_idx").execute();
  await db.schema.alterTable("games").dropColumn("is_reference_game").execute();
}
