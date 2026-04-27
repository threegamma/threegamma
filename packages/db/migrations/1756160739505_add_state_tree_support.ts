import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Add state_tree_yaml column to game_versions table
  await db.schema.alterTable("game_versions").addColumn("state_tree_yaml", "text").execute();

  // Create game_nodes table for game node files
  await db.schema
    .createTable("game_nodes")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("game_version_id", "integer", (col) =>
      col.notNull().references("game_versions.id").onDelete("cascade"),
    )
    .addColumn("node_name", "varchar(255)", (col) => col.notNull())
    .addColumn("implementation", "text", (col) => col.notNull())
    .addColumn("test_code", "text")
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Add unique constraint on game_version_id + node_name
  await db.schema
    .createIndex("game_nodes_version_name_unique")
    .on("game_nodes")
    .columns(["game_version_id", "node_name"])
    .unique()
    .execute();
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop game_nodes table
  await db.schema.dropTable("game_nodes").execute();

  // Remove state_tree_yaml column from game_versions table
  await db.schema.alterTable("game_versions").dropColumn("state_tree_yaml").execute();
}
