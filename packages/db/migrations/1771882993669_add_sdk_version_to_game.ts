import type { Kysely } from "kysely";

// `any` is required here since migrations should be frozen in time.
export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("game_versions").addColumn("sdk_version", "varchar(50)").execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("game_versions").dropColumn("sdk_version").execute();
}
