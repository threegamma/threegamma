import type { Kysely } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Add cover_image_url column (nullable)
  await db.schema.alterTable("games").addColumn("cover_image_url", "text").execute();

  // Add remixable column (not null with default)
  await db.schema
    .alterTable("games")
    .addColumn("remixable", "boolean", (col) => col.notNull().defaultTo(false))
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop columns in reverse order
  await db.schema.alterTable("games").dropColumn("remixable").execute();

  await db.schema.alterTable("games").dropColumn("cover_image_url").execute();
}
