import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await sql`ALTER TYPE loom_message_role ADD VALUE IF NOT EXISTS 'attachment'`.execute(db);
}

export async function down(_db: Kysely<any>): Promise<void> {
  // PostgreSQL doesn't support removing enum values directly.
  // The value will remain but won't be used after rollback.
}
