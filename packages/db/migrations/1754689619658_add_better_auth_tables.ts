import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Users table for Better Auth (using actual column names Better Auth expects)
  await db.schema
    .createTable("user")
    .addColumn("id", "varchar(255)", (col) => col.primaryKey())
    .addColumn("name", "varchar(255)", (col) => col.notNull())
    .addColumn("email", "varchar(255)", (col) => col.notNull().unique())
    .addColumn("emailVerified", "boolean", (col) => col.notNull().defaultTo(false))
    .addColumn("image", "text")
    .addColumn("createdAt", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updatedAt", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Sessions table for Better Auth
  await db.schema
    .createTable("session")
    .addColumn("id", "varchar(255)", (col) => col.primaryKey())
    .addColumn("userId", "varchar(255)", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addColumn("token", "varchar(255)", (col) => col.notNull().unique())
    .addColumn("expiresAt", "timestamp", (col) => col.notNull())
    .addColumn("ipAddress", "varchar(45)")
    .addColumn("userAgent", "text")
    .addColumn("createdAt", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updatedAt", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Accounts table for Better Auth
  await db.schema
    .createTable("account")
    .addColumn("id", "varchar(255)", (col) => col.primaryKey())
    .addColumn("userId", "varchar(255)", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addColumn("accountId", "varchar(255)", (col) => col.notNull())
    .addColumn("providerId", "varchar(255)", (col) => col.notNull())
    .addColumn("accessToken", "text")
    .addColumn("refreshToken", "text")
    .addColumn("accessTokenExpiresAt", "timestamp")
    .addColumn("refreshTokenExpiresAt", "timestamp")
    .addColumn("scope", "varchar(255)")
    .addColumn("idToken", "text")
    .addColumn("password", "varchar(255)")
    .addColumn("createdAt", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updatedAt", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Verification table for Better Auth
  await db.schema
    .createTable("verification")
    .addColumn("id", "varchar(255)", (col) => col.primaryKey())
    .addColumn("identifier", "varchar(255)", (col) => col.notNull())
    .addColumn("value", "varchar(255)", (col) => col.notNull())
    .addColumn("expiresAt", "timestamp", (col) => col.notNull())
    .addColumn("createdAt", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updatedAt", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Better Auth indexes
  await db.schema.createIndex("user_email_idx").on("user").column("email").execute();

  await db.schema.createIndex("session_user_id_idx").on("session").column("userId").execute();
  await db.schema.createIndex("session_token_idx").on("session").column("token").execute();

  await db.schema.createIndex("account_user_id_idx").on("account").column("userId").execute();
  await db.schema
    .createIndex("account_provider_account_unique")
    .on("account")
    .columns(["providerId", "accountId"])
    .unique()
    .execute();

  await db.schema
    .createIndex("verification_identifier_idx")
    .on("verification")
    .column("identifier")
    .execute();

  // Update the match_players table to reference the new user table
  await db.schema
    .alterTable("match_players")
    .alterColumn("user_id", (col) => col.setDataType("varchar(255)"))
    .execute();

  // Add foreign key constraint to match_players.user_id
  await db.schema
    .alterTable("match_players")
    .addForeignKeyConstraint("match_players_user_id_fkey", ["user_id"], "user", ["id"])
    .execute();

  // Add update triggers for Better Auth tables
  await sql`CREATE TRIGGER update_user_updated_at BEFORE UPDATE ON "user" FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
  await sql`CREATE TRIGGER update_session_updated_at BEFORE UPDATE ON session FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
  await sql`CREATE TRIGGER update_account_updated_at BEFORE UPDATE ON account FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
  await sql`CREATE TRIGGER update_verification_updated_at BEFORE UPDATE ON verification FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop triggers
  await sql`DROP TRIGGER IF EXISTS update_verification_updated_at ON verification`.execute(db);
  await sql`DROP TRIGGER IF EXISTS update_account_updated_at ON account`.execute(db);
  await sql`DROP TRIGGER IF EXISTS update_session_updated_at ON session`.execute(db);
  await sql`DROP TRIGGER IF EXISTS update_user_updated_at ON "user"`.execute(db);

  // Remove foreign key constraint from match_players
  await db.schema
    .alterTable("match_players")
    .dropConstraint("match_players_user_id_fkey")
    .ifExists()
    .execute();

  // Clear user_id values and revert column type
  await sql`UPDATE match_players SET user_id = NULL`.execute(db);

  await sql`ALTER TABLE match_players ALTER COLUMN user_id TYPE integer USING NULL`.execute(db);

  // Drop Better Auth tables
  await db.schema.dropTable("verification").ifExists().cascade().execute();
  await db.schema.dropTable("account").ifExists().cascade().execute();
  await db.schema.dropTable("session").ifExists().cascade().execute();
  await db.schema.dropTable("user").ifExists().cascade().execute();
}
