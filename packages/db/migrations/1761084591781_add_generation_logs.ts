import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Create generation_logs table for tracking generation progress messages
  await db.schema
    .createTable("generation_logs")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("job_id", "integer", (col) =>
      col.notNull().references("jobs.id").onDelete("cascade"),
    )
    .addColumn("message_type", "varchar(20)", (col) => col.notNull())
    .addColumn("content", "text", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Create index for efficient queries by job_id
  await db.schema
    .createIndex("idx_generation_logs_job_id")
    .on("generation_logs")
    .column("job_id")
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop the index first
  await db.schema.dropIndex("idx_generation_logs_job_id").execute();

  // Drop the table
  await db.schema.dropTable("generation_logs").execute();
}
