import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time
export async function up(db: Kysely<any>): Promise<void> {
  // Create match_logs table
  await db.schema
    .createTable("match_logs")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("match_id", "integer", (col) =>
      col.notNull().references("matches.id").onDelete("cascade"),
    )
    .addColumn("text", "text", (col) => col.notNull())
    .addColumn("visible_to", sql`text[]`) // Array of player IDs who can see this
    .addColumn("visible_except", sql`text[]`) // Array of player IDs who cannot see this
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Create indexes for efficient queries
  await db.schema
    .createIndex("match_logs_match_id_idx")
    .on("match_logs")
    .column("match_id")
    .execute();

  await db.schema
    .createIndex("match_logs_created_at_idx")
    .on("match_logs")
    .column("created_at")
    .execute();

  // GIN index for array operations on visible_to
  await sql`CREATE INDEX match_logs_visible_to_idx ON match_logs USING GIN(visible_to)`.execute(db);

  // GIN index for array operations on visible_except
  await sql`CREATE INDEX match_logs_visible_except_idx ON match_logs USING GIN(visible_except)`.execute(
    db,
  );
}

export async function down(db: Kysely<any>): Promise<void> {
  // Drop indexes
  await sql`DROP INDEX IF EXISTS match_logs_visible_except_idx`.execute(db);
  await sql`DROP INDEX IF EXISTS match_logs_visible_to_idx`.execute(db);
  await db.schema.dropIndex("match_logs_created_at_idx").ifExists().execute();
  await db.schema.dropIndex("match_logs_match_id_idx").ifExists().execute();

  // Drop table
  await db.schema.dropTable("match_logs").ifExists().execute();
}
