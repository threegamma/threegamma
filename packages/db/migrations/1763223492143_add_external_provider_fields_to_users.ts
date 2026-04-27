import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add auth_provider column with default 'fifthdoor' for existing users
  // Using snake_case for database column (Kysely camelCase plugin converts to authProvider in TypeScript)
  await db.schema
    .alterTable("user")
    .addColumn("auth_provider", "varchar(50)", (col) => col.notNull().defaultTo("fifthdoor"))
    .execute();

  // Add external_id column for external platform user IDs (nullable, only external users have these)
  await db.schema.alterTable("user").addColumn("external_id", "varchar(255)").execute();

  // Drop the existing unique index on username
  await db.schema.dropIndex("user_username_unique_idx").ifExists().execute();

  // Create composite unique index on (username, auth_provider)
  // This allows the same username to exist across different auth providers
  await db.schema
    .createIndex("user_username_auth_provider_unique_idx")
    .unique()
    .on("user")
    .columns(["username", "auth_provider"])
    .execute();

  // Create composite unique index on (external_id, auth_provider)
  // Ensures external_id is unique within each auth provider
  // NULL external_ids are allowed (for internal users) and don't violate uniqueness
  await db.schema
    .createIndex("user_external_id_auth_provider_unique_idx")
    .unique()
    .on("user")
    .columns(["external_id", "auth_provider"])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop the composite unique index
  await db.schema.dropIndex("user_username_auth_provider_unique_idx").ifExists().execute();

  // Restore the original unique index on username only
  await db.schema
    .createIndex("user_username_unique_idx")
    .unique()
    .on("user")
    .column("username")
    .execute();

  // Drop the composite unique index on external_id and auth_provider
  await db.schema.dropIndex("user_external_id_auth_provider_unique_idx").ifExists().execute();

  // Drop the external_id column
  await db.schema.alterTable("user").dropColumn("external_id").execute();

  // Drop the auth_provider column
  await db.schema.alterTable("user").dropColumn("auth_provider").execute();
}
