import type { Kysely } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Add phase and todoId columns for better deduplication tracking
  await db.schema
    .alterTable("generation_logs")
    .addColumn("phase", "varchar(50)", (col) => col)
    .addColumn("todo_id", "varchar(100)", (col) => col)
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Remove phase and todoId columns
  await db.schema.alterTable("generation_logs").dropColumn("phase").dropColumn("todo_id").execute();
}
