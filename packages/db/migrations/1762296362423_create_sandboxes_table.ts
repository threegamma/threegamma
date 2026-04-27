import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Create sandboxes table to track E2B sandbox lifecycle
  await db.schema
    .createTable("sandboxes")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("sandbox_id", "varchar(255)", (col) => col.notNull().unique())
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Index on game_id for lookups
  await db.schema.createIndex("sandboxes_game_id_idx").on("sandboxes").column("game_id").execute();

  // Index on sandbox_id for E2B lookups
  await db.schema
    .createIndex("sandboxes_sandbox_id_idx")
    .on("sandboxes")
    .column("sandbox_id")
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("sandboxes").execute();
}
