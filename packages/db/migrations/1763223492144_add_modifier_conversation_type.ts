import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add 'modifier' to conversation_type enum
  await sql`ALTER TYPE conversation_type ADD VALUE 'modifier'`.execute(db);
}

export async function down(_db: Kysely<any>): Promise<void> {
  // Note: PostgreSQL doesn't support removing enum values directly
  // In production, you would need to recreate the enum type
  // For development, this is acceptable
}
