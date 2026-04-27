import type { Kysely } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // First, add the column as nullable
  await db.schema.alterTable("games").addColumn("owner_user_id", "varchar(255)").execute();

  // Get the test user ID
  const testUser = await db
    .selectFrom("user")
    .select("id")
    .where("email", "=", "test@fifthdoor.com")
    .executeTakeFirst();

  if (testUser) {
    // Update existing games to have the test user as owner
    await db
      .updateTable("games")
      .set("owner_user_id", testUser.id)
      .where("owner_user_id", "is", null)
      .execute();
  }

  // Now make the column not null
  await db.schema
    .alterTable("games")
    .alterColumn("owner_user_id", (col) => col.setNotNull())
    .execute();

  // Add index on owner_user_id
  await db.schema
    .createIndex("games_owner_user_id_idx")
    .on("games")
    .column("owner_user_id")
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop index and column
  await db.schema.dropIndex("games_owner_user_id_idx").ifExists().execute();

  await db.schema.alterTable("games").dropColumn("owner_user_id").execute();
}
