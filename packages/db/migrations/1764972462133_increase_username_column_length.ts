import type { Kysely } from "kysely";

export async function up(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("user")
    .alterColumn("username", (col) => col.setDataType("varchar(32)"))
    .execute();

  await db.schema
    .alterTable("lobbyPlayers")
    .alterColumn("bot_username", (col) => col.setDataType("varchar(32)"))
    .execute();
}

export async function down(db: Kysely<unknown>): Promise<void> {
  await db.schema
    .alterTable("user")
    .alterColumn("username", (col) => col.setDataType("varchar(20)"))
    .execute();

  await db.schema
    .alterTable("lobbyPlayers")
    .alterColumn("bot_username", (col) => col.setDataType("varchar(20)"))
    .execute();
}
