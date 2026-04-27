import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Add 'local' value to player_type_enum for couch co-op support
  await sql`ALTER TYPE player_type_enum ADD VALUE IF NOT EXISTS 'local'`.execute(db);
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(_db: Kysely<any>): Promise<void> {
  // PostgreSQL doesn't support removing values from enums directly
  // To truly revert, would need to: create new enum, update columns, drop old enum
}
