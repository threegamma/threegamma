import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("game_invites")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("from_user_id", "varchar(36)", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addColumn("to_user_id", "varchar(36)", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("lobby_id", "integer", (col) => col.notNull())
    .addColumn("lobby_password", "varchar(255)", (col) => col.notNull())
    .addColumn("status", "varchar(20)", (col) => col.notNull().defaultTo("pending"))
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .createIndex("game_invites_to_user_status_idx")
    .on("game_invites")
    .columns(["to_user_id", "status"])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("game_invites").ifExists().cascade().execute();
}
