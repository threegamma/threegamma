import { generateRandomUsername } from "@fifth-door/utils";
import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add username column as nullable
  await db.schema.alterTable("user").addColumn("username", "varchar(20)").execute();

  // Add avatar_url column (nullable)
  await db.schema.alterTable("user").addColumn("avatar_url", "text").execute();

  // Generate on-brand random usernames for existing users
  const users = await db.selectFrom("user").select(["id", "email"]).execute();

  for (const user of users) {
    let username: string;
    let attempts = 0;
    let isUnique = false;

    while (!isUnique && attempts < 10) {
      username = generateRandomUsername();

      const existing = await db
        .selectFrom("user")
        .select("id")
        .where("username", "=", username!)
        .executeTakeFirst();

      if (!existing) {
        isUnique = true;
      }
      attempts++;
    }

    if (isUnique) {
      await db.updateTable("user").set({ username: username! }).where("id", "=", user.id).execute();
    }
  }

  // Create unique index on username
  // Note: Column remains nullable to allow better-auth to create users,
  // but username is set immediately after creation
  await db.schema
    .createIndex("user_username_unique_idx")
    .unique()
    .on("user")
    .column("username")
    .execute();

  // Add index for faster username lookups
  await db.schema.createIndex("user_username_idx").on("user").column("username").execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop indexes
  await db.schema.dropIndex("user_username_idx").ifExists().execute();
  await db.schema.dropIndex("user_username_unique_idx").ifExists().execute();

  // Drop columns
  await db.schema.alterTable("user").dropColumn("username").execute();
  await db.schema.alterTable("user").dropColumn("avatar_url").execute();
}
