import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("lobbyPlayers").addColumn("bot_username", "varchar(20)").execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("lobbyPlayers").dropColumn("bot_username").execute();
}
