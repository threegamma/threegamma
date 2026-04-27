import type { Kysely } from "kysely";
import { sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await sql`ALTER TABLE matches ALTER COLUMN game_state DROP DEFAULT`.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`ALTER TABLE matches ALTER COLUMN game_state SET DEFAULT '{}'`.execute(db);
}
