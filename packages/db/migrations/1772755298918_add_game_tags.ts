import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("game_tags")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("tag", "text", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addUniqueConstraint("game_tags_game_id_tag_unique", ["game_id", "tag"])
    .execute();

  await db.schema.createIndex("idx_game_tags_tag").on("game_tags").column("tag").execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("game_tags").ifExists().cascade().execute();
}
