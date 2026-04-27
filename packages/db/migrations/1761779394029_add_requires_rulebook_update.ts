import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("builder_modification_plans")
    .addColumn("requires_rulebook_update", "boolean", (col) => col.notNull().defaultTo(false))
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("builder_modification_plans")
    .dropColumn("requires_rulebook_update")
    .execute();
}
