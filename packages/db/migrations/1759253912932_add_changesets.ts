import { type Kysely, sql } from "kysely";

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function up(db: Kysely<any>): Promise<void> {
  // Create changeset status enum
  await db.schema
    .createType("changeset_status_enum")
    .asEnum(["pending", "running", "completed", "failed"])
    .execute();

  await db.schema
    .createType("changeset_source_enum")
    .asEnum(["builder-plan", "chat-command", "manual"])
    .execute();

  // Create changesets table
  await db.schema
    .createTable("changesets")
    .addColumn("id", "serial", (col) => col.primaryKey())
    .addColumn("source", sql`changeset_source_enum`, (col) =>
      col.notNull().defaultTo("builder-plan"),
    )
    .addColumn("plan_id", "integer", (col) =>
      col.notNull().references("builder_modification_plans.id").onDelete("cascade"),
    )
    .addColumn("game_id", "integer", (col) =>
      col.notNull().references("games.id").onDelete("cascade"),
    )
    .addColumn("source_game_version_id", "integer", (col) =>
      col.notNull().references("game_versions.id").onDelete("cascade"),
    )
    .addColumn("result_game_version_id", "integer", (col) =>
      col.references("game_versions.id").onDelete("set null"),
    )
    .addColumn("job_id", "integer", (col) => col.references("jobs.id").onDelete("set null"))
    .addColumn("status", sql`changeset_status_enum`, (col) => col.notNull().defaultTo("pending"))
    .addColumn("current_step", "text")
    .addColumn("progress", "integer", (col) => col.notNull().defaultTo(0))
    .addColumn("error_message", "text")
    .addColumn("execution_log", "jsonb")
    .addColumn("code", "text")
    .addColumn("diff", "text")
    .addColumn("started_at", "timestamp")
    .addColumn("completed_at", "timestamp")
    .addColumn("created_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .execute();

  // Create indexes for better query performance
  await db.schema
    .createIndex("changesets_plan_id_idx")
    .on("changesets")
    .column("plan_id")
    .execute();

  await db.schema
    .createIndex("changesets_game_id_idx")
    .on("changesets")
    .column("game_id")
    .execute();

  await db.schema.createIndex("changesets_status_idx").on("changesets").column("status").execute();

  await db.schema.createIndex("changesets_job_id_idx").on("changesets").column("job_id").execute();

  // Add update trigger for changesets
  await sql`CREATE TRIGGER update_changesets_updated_at BEFORE UPDATE ON changesets FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()`.execute(
    db,
  );
}

// `any` is required here since migrations should be frozen in time. alternatively, keep a "snapshot" db interface.
export async function down(db: Kysely<any>): Promise<void> {
  // Drop trigger
  await sql`DROP TRIGGER IF EXISTS update_changesets_updated_at ON changesets`.execute(db);

  // Drop indexes
  await db.schema.dropIndex("changesets_job_id_idx").ifExists().execute();
  await db.schema.dropIndex("changesets_status_idx").ifExists().execute();
  await db.schema.dropIndex("changesets_game_id_idx").ifExists().execute();
  await db.schema.dropIndex("changesets_plan_id_idx").ifExists().execute();

  // Drop table
  await db.schema.dropTable("changesets").ifExists().cascade().execute();

  // Drop enums
  await sql`DROP TYPE IF EXISTS changeset_status_enum`.execute(db);
  await sql`DROP TYPE IF EXISTS changeset_source_enum`.execute(db);
}
