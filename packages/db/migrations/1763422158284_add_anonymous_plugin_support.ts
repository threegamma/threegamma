import type { Kysely } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Add isAnonymous column to user table for Better Auth anonymous plugin
  await db.schema
    .alterTable("user")
    .addColumn("isAnonymous", "boolean", (col) => col.defaultTo(false).notNull())
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Remove isAnonymous column from user table
  await db.schema.alterTable("user").dropColumn("isAnonymous").execute();
}
