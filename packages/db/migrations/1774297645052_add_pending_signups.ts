import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("pending_signups")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("launch_user_id", "varchar(255)", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addColumn("email", "varchar(255)", (col) => col.notNull())
    .addColumn("token", "varchar(255)", (col) => col.notNull().unique())
    .addColumn("expires_at", "timestamp", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addUniqueConstraint("pending_signups_launch_user_unique", ["launch_user_id"])
    .addUniqueConstraint("pending_signups_email_unique", ["email"])
    .execute();

  await db.schema
    .createIndex("pending_signups_expires_at_idx")
    .on("pending_signups")
    .column("expires_at")
    .execute();

  await sql`
    CREATE TRIGGER update_pending_signups_updated_at
    BEFORE UPDATE ON pending_signups
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column()
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  await sql`DROP TRIGGER IF EXISTS update_pending_signups_updated_at ON pending_signups`.execute(
    db,
  );
  await db.schema.dropTable("pending_signups").ifExists().cascade().execute();
}
