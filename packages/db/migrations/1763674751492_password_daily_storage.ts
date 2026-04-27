import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Passwords table for Password Daily
  await db.schema
    .createTable("game_passworddaily_passwords")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("date", "text", (col) => col.notNull().unique())
    .addColumn("password_word", "text", (col) => col.notNull())
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Index on passwords for efficient date lookups
  await db.schema
    .createIndex("idx_passwords_date")
    .on("game_passworddaily_passwords")
    .column("date")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("game_passworddaily_passwords").execute();
}
