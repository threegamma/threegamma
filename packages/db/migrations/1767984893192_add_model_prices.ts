import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("model_prices")
    .addColumn("model_key", "varchar(100)", (col) => col.primaryKey())
    .addColumn("input", "decimal(10, 4)", (col) => col.notNull())
    .addColumn("output", "decimal(10, 4)", (col) => col.notNull())
    .addColumn("cache_writes", "decimal(10, 4)", (col) => col.notNull())
    .addColumn("cache_reads", "decimal(10, 4)", (col) => col.notNull())
    .addColumn("created_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamptz", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("model_prices").execute();
}
