import type { Kysely } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("verification")
    .alterColumn("value", (col) => col.setDataType("text"))
    .execute();
}

export async function down(db: Kysely<any>): Promise<void> {
  await db.schema
    .alterTable("verification")
    .alterColumn("value", (col) => col.setDataType("varchar(255)"))
    .execute();
}
