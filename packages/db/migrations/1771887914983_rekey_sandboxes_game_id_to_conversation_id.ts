import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("conversations").addColumn("sandbox_id", "varchar(255)").execute();

  await sql`
    UPDATE conversations
    SET sandbox_id = s.sandbox_id
    FROM sandboxes s
    WHERE s.game_id = conversations.game_id
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("conversations").dropColumn("sandbox_id").execute();
}
