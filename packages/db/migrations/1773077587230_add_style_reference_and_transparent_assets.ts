import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("games").addColumn("style_reference_url", "varchar(1024)").execute();
  await sql`ALTER TABLE game_assets ADD COLUMN transparent boolean NOT NULL DEFAULT false`.execute(
    db,
  );
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`ALTER TABLE game_assets DROP COLUMN transparent`.execute(db);
  await db.schema.alterTable("games").dropColumn("style_reference_url").execute();
}
