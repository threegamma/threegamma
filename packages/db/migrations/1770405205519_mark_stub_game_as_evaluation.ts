import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await sql`UPDATE games SET evaluation = true WHERE slug = '__stub-game__'`.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`UPDATE games SET evaluation = false WHERE slug = '__stub-game__'`.execute(db);
}
