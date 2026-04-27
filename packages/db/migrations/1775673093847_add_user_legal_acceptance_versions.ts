import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("user")
    .addColumn("tos_accepted_version", "text")
    .addColumn("privacy_policy_accepted_version", "text")
    .execute();

  await db.schema
    .createTable("legal_document_versions")
    .addColumn("doc_type", "text", (col) => col.notNull().primaryKey())
    .addColumn("current_version", "text", (col) => col.notNull())
    .addColumn("document_url", "text", (col) => col.notNull())
    .addColumn("effective_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addColumn("updated_at", "timestamp", (col) => col.notNull().defaultTo(sql`now()`))
    .addCheckConstraint(
      "legal_document_versions_doc_type_check",
      sql`doc_type IN ('tos', 'privacyPolicy')`,
    )
    .execute();

  await db
    .insertInto("legal_document_versions")
    .values([
      {
        doc_type: "tos",
        current_version: "2026-04-13",
        document_url: "https://fifthdoor.com/terms",
      },
      {
        doc_type: "privacyPolicy",
        current_version: "2026-04-13",
        document_url: "https://fifthdoor.com/privacy",
      },
    ])
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema.dropTable("legal_document_versions").execute();

  await db.schema
    .alterTable("user")
    .dropColumn("tos_accepted_version")
    .dropColumn("privacy_policy_accepted_version")
    .execute();
}
