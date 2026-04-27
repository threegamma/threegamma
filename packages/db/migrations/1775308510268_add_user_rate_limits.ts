import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("user")
    .addColumn("session_token_limit", "bigint")
    .addColumn("user_token_limit", "bigint")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("user")
    .dropColumn("session_token_limit")
    .dropColumn("user_token_limit")
    .execute();
}
