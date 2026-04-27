import { type Kysely, sql } from "kysely";

export async function up(db: Kysely<any>): Promise<void> {
  // Convert timestamp columns to timestamptz for proper timezone handling
  await sql`
    ALTER TABLE jobs 
    ALTER COLUMN created_at TYPE timestamptz USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE timestamptz USING updated_at AT TIME ZONE 'UTC',
    ALTER COLUMN completed_at TYPE timestamptz USING completed_at AT TIME ZONE 'UTC'
  `.execute(db);
}

export async function down(db: Kysely<any>): Promise<void> {
  // Revert to timestamp without timezone
  await sql`
    ALTER TABLE jobs 
    ALTER COLUMN created_at TYPE timestamp USING created_at AT TIME ZONE 'UTC',
    ALTER COLUMN updated_at TYPE timestamp USING updated_at AT TIME ZONE 'UTC',
    ALTER COLUMN completed_at TYPE timestamp USING completed_at AT TIME ZONE 'UTC'
  `.execute(db);
}
