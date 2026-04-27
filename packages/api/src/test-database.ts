import crypto from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import type { KyselyDatabase } from "@fifth-door/db";
import { createDatabase } from "@fifth-door/db";
import { createJiti } from "jiti";
import type { Migration } from "kysely";
import { Migrator, sql } from "kysely";

const TEMPLATE_DB_NAME = "conduit_test_template";
let templateDbCreated = false;
let templateDbCreationPromise: Promise<void> | null = null;
let originalDbUrl: string | undefined;

// Test harness creates users as needed via middleware

// Create the template database once with all migrations
export async function ensureTemplateDatabase(): Promise<void> {
  if (templateDbCreated) return;

  // If already creating, wait for that to complete
  if (templateDbCreationPromise) {
    return templateDbCreationPromise;
  }

  // Start the creation process
  templateDbCreationPromise = createTemplateDatabase();
  return templateDbCreationPromise;
}

async function createTemplateDatabase(): Promise<void> {
  originalDbUrl = process.env.DATABASE_URL;
  if (!originalDbUrl) {
    throw new Error("DATABASE_URL environment variable is required for tests");
  }

  const mainDb = createDatabase(originalDbUrl);

  try {
    // Check if template database exists
    const result = await sql`SELECT 1 FROM pg_database WHERE datname = ${TEMPLATE_DB_NAME}`.execute(
      mainDb,
    );

    let shouldRunMigrations = false;

    if (result.rows.length === 0) {
      console.log(`Creating template database: ${TEMPLATE_DB_NAME}`);

      try {
        // Create template database
        await sql`CREATE DATABASE ${sql.id(TEMPLATE_DB_NAME)}`.execute(mainDb);
        shouldRunMigrations = true;
      } catch (error: unknown) {
        // If database already exists (race condition), check if we need migrations
        const errorMessage = error instanceof Error ? error.message : String(error);
        if (errorMessage.includes("already exists") || errorMessage.includes("duplicate key")) {
          console.log(`Template database already exists (created by concurrent test)`);
          // Database exists, but we still might need to run migrations if the other process failed
          shouldRunMigrations = false;
        } else {
          throw error;
        }
      }
    }

    // Always try to connect and check migrations (in case of concurrent creation failures)
    if (shouldRunMigrations) {
      // Connect to template database and run migrations
      const url = new URL(originalDbUrl);
      url.pathname = `/${TEMPLATE_DB_NAME}`;
      const templateDbUrl = url.toString();
      const templateDb = createDatabase(templateDbUrl);

      // Run migrations using jiti to handle TypeScript files
      const migrationFolder = path.join(__dirname, "../../db/migrations");
      const jiti = createJiti(import.meta.url, {
        interopDefault: true,
      });

      const provider = {
        async getMigrations(): Promise<Record<string, Migration>> {
          const files = await fs.promises.readdir(migrationFolder);
          const migrations: Record<string, Migration> = {};

          for (const fileName of files) {
            if (!fileName.endsWith(".ts") && !fileName.endsWith(".mts")) continue;

            const filePath = path.join(migrationFolder, fileName);
            const module = (await jiti.import(filePath)) as {
              default?: Migration;
            } & Migration;
            const migrationKey = fileName.replace(/\.(ts|mts)$/, "");

            const migration = module.default || module;
            if (migration && typeof migration.up === "function") {
              migrations[migrationKey] = migration;
            }
          }

          return migrations;
        },
      };

      const migrator = new Migrator({
        db: templateDb,
        provider,
      });

      const { error } = await migrator.migrateToLatest();
      if (error) {
        throw error;
      }

      // Note: No seeds needed - test harness creates users as needed

      await templateDb.destroy();
      console.log(`Template database created successfully`);
    } else {
      console.log(`Template database already exists and ready`);
    }

    templateDbCreated = true;
  } finally {
    await mainDb.destroy();
  }
}

// Create a test database for a specific test
export async function createTestDatabase(
  testName: string,
): Promise<{ db: KyselyDatabase; cleanup: () => Promise<void> }> {
  await ensureTemplateDatabase();

  // Generate unique test database name (PostgreSQL max is 63 chars)
  // Use a hash of the test name to keep it short but unique
  const hash = crypto.createHash("md5").update(testName).digest("hex").substring(0, 8);
  const testDbName = `test_${hash}_${process.pid}_${Date.now()}`.toLowerCase();

  const mainDb = createDatabase(originalDbUrl!);

  try {
    // Disable notices to avoid truncation warnings
    await sql`SET client_min_messages TO WARNING`.execute(mainDb);

    // Create test database from template
    await sql`CREATE DATABASE ${sql.id(testDbName)} TEMPLATE ${sql.id(TEMPLATE_DB_NAME)}`.execute(
      mainDb,
    );
  } finally {
    await mainDb.destroy();
  }

  // Connect to the new test database
  const url = new URL(originalDbUrl!);
  url.pathname = `/${testDbName}`;
  const testDbUrl = url.toString();

  // Set DATABASE_URL for the test
  process.env.DATABASE_URL = testDbUrl;

  const db = createDatabase(testDbUrl);

  // Cleanup function
  const cleanup = async () => {
    await db.destroy();

    // Restore original DATABASE_URL
    process.env.DATABASE_URL = originalDbUrl;

    const mainDb = createDatabase(originalDbUrl!);
    try {
      // Terminate connections and drop database
      await sql`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = ${testDbName} AND pid <> pg_backend_pid()`.execute(
        mainDb,
      );
      await sql`DROP DATABASE IF EXISTS ${sql.id(testDbName)}`.execute(mainDb);
    } finally {
      await mainDb.destroy();
    }
  };

  return { db, cleanup };
}

// Clean up template database (call this in global teardown)
export async function cleanupTemplateDatabase(): Promise<void> {
  if (!templateDbCreated) return;

  const mainDb = createDatabase(originalDbUrl!);
  try {
    await sql`SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = ${TEMPLATE_DB_NAME} AND pid <> pg_backend_pid()`.execute(
      mainDb,
    );
    await sql`DROP DATABASE IF EXISTS ${sql.id(TEMPLATE_DB_NAME)}`.execute(mainDb);
    console.log(`Template database ${TEMPLATE_DB_NAME} dropped`);
  } finally {
    await mainDb.destroy();
  }
}
