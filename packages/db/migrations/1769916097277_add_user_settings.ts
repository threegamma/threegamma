import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add settings JSONB column for storing user preferences
  // Default to empty object so we can use JSONB operators without null checks
  await db.schema
    .alterTable("user")
    .addColumn("settings", "jsonb", (col) => col.notNull().defaultTo(sql`'{}'::jsonb`))
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.alterTable("user").dropColumn("settings").execute();
}
