import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Rulebooks table
  await db.schema
    .createTable("rulebooks")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("name", "varchar(255)", (col) => col.notNull())
    .addColumn("content", "text", (col) => col.notNull())
    .addColumn("remixable", "boolean", (col) => col.notNull().defaultTo(false))
    .addColumn("owner_user_id", "varchar(255)", (col) =>
      col.notNull().references("user.id").onDelete("cascade"),
    )
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Create indexes
  await db.schema
    .createIndex("rulebooks_owner_user_id_idx")
    .on("rulebooks")
    .column("owner_user_id")
    .execute();

  // Add update trigger for rulebooks
  await sql`CREATE TRIGGER update_rulebooks_updated_at BEFORE UPDATE ON rulebooks FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop trigger
  await sql`DROP TRIGGER IF EXISTS update_rulebooks_updated_at ON rulebooks`.execute(db);

  // Drop table
  await db.schema.dropTable("rulebooks").ifExists().cascade().execute();
}
