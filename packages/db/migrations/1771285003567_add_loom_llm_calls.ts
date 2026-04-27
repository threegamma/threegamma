import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .createTable("loom_llm_calls")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("match_id", "integer", (col) => col.notNull())
    .addColumn("game_id", "integer", (col) => col.notNull())
    .addColumn("player_id", "integer")
    .addColumn("call_id", "text", (col) => col.notNull())
    .addColumn("tier", "text", (col) => col.notNull())
    .addColumn("prompt", "text", (col) => col.notNull())
    .addColumn("response", "jsonb")
    .addColumn("latency_ms", "integer")
    .addColumn("success", "boolean", (col) => col.notNull())
    .addColumn("error", "text")
    .addColumn("context", "jsonb")
    .addColumn("created_at", "timestamptz", (col) => col.defaultTo(sql`now()`).notNull())
    .execute();

  await db.schema
    .createIndex("idx_loom_llm_calls_match_id")
    .on("loom_llm_calls")
    .column("match_id")
    .execute();

  await db.schema
    .createIndex("idx_loom_llm_calls_game_id")
    .on("loom_llm_calls")
    .column("game_id")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("loom_llm_calls").execute();
}
