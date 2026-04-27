import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Add unique code to users
  await db.schema.alterTable("user").addColumn("code", "varchar(6)").execute();

  await db.schema.createIndex("user_code_unique_idx").unique().on("user").column("code").execute();

  // Create friend request status enum
  await db.schema
    .createType("friend_request_status")
    .asEnum(["pending", "accepted", "declined", "canceled"])
    .execute();

  // Create friend_requests table
  await db.schema
    .createTable("friend_requests")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("from_user_id", "varchar(36)", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addColumn("to_user_id", "varchar(36)", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addColumn("status", sql`friend_request_status`, (col) => col.notNull().defaultTo("pending"))
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Prevent self-requests and duplicate requests
  await db.schema
    .alterTable("friend_requests")
    .addCheckConstraint("friend_requests_no_self", sql`from_user_id != to_user_id`)
    .execute();

  await db.schema
    .createIndex("friend_requests_from_to_unique_idx")
    .unique()
    .on("friend_requests")
    .columns(["from_user_id", "to_user_id"])
    .execute();

  await db.schema
    .createIndex("friend_requests_from_user_id_idx")
    .on("friend_requests")
    .column("from_user_id")
    .execute();

  await db.schema
    .createIndex("friend_requests_to_user_id_idx")
    .on("friend_requests")
    .column("to_user_id")
    .execute();

  // Updated_at trigger
  await sql`CREATE TRIGGER update_friend_requests_updated_at BEFORE UPDATE ON friend_requests FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );

  // Create friendships table (two rows per friendship for easy querying)
  await db.schema
    .createTable("friendships")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("user_id", "varchar(36)", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addColumn("friend_user_id", "varchar(36)", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  await db.schema
    .alterTable("friendships")
    .addCheckConstraint("friendships_no_self", sql`user_id != friend_user_id`)
    .execute();

  await db.schema
    .createIndex("friendships_user_friend_unique_idx")
    .unique()
    .on("friendships")
    .columns(["user_id", "friend_user_id"])
    .execute();

  await db.schema
    .createIndex("friendships_user_id_idx")
    .on("friendships")
    .column("user_id")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`DROP TRIGGER IF EXISTS update_friend_requests_updated_at ON friend_requests`.execute(
    db,
  );
  await db.schema.dropTable("friendships").ifExists().cascade().execute();
  await db.schema.dropTable("friend_requests").ifExists().cascade().execute();
  await sql`DROP TYPE IF EXISTS friend_request_status`.execute(db);
  await db.schema.alterTable("user").dropColumn("code").execute();
}
