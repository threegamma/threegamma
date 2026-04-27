import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("loom_embedding_calls")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("match_id", "integer", (col) => col.notNull())
    .addColumn("game_id", "integer", (col) => col.notNull())
    .addColumn("operation", "text", (col) => col.notNull())
    .addColumn("query", "text", (col) => col.notNull())
    .addColumn("candidates", "jsonb", (col) => col.notNull())
    .addColumn("result", "jsonb")
    .addColumn("latency_ms", "integer")
    .addColumn("success", "boolean", (col) => col.notNull())
    .addColumn("error", "text")
    .addColumn("created_at", "timestamptz", (col) => col.defaultTo(sql`now()`).notNull())
    .execute();

  await db.schema
    .createIndex("idx_loom_embedding_calls_match_id")
    .on("loom_embedding_calls")
    .column("match_id")
    .execute();

  await db.schema
    .createIndex("idx_loom_embedding_calls_game_id")
    .on("loom_embedding_calls")
    .column("game_id")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("loom_embedding_calls").execute();
}
