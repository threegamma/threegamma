import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("votes")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("key", "varchar(255)", (col) => col.notNull())
    .addColumn("player_id", "varchar(255)", (col) => col.notNull())
    .addColumn("option_id", "varchar(255)", (col) => col.notNull())
    .addColumn("match_id", "integer")
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addUniqueConstraint("votes_game_key_player_unique", ["game_id", "key", "player_id"])
    .execute();

  await db.schema
    .createIndex("votes_game_key_idx")
    .on("votes")
    .columns(["game_id", "key"])
    .execute();

  await db.schema
    .createIndex("votes_game_key_match_idx")
    .on("votes")
    .columns(["game_id", "key", "match_id"])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("votes").execute();
}
