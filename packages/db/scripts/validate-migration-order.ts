import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const migrationsDir = join(__dirname, "../migrations");

interface Migration {
  filename: string;
  timestamp: number;
}

function parseMigrations(filenames: string[]): Migration[] {
  return filenames
    .filter((f) => f.endsWith(".ts"))
    .map((filename) => {
      const timestamp = Number.parseInt(filename.split("_")[0], 10);
      return { filename, timestamp };
    })
    .sort((a, b) => a.timestamp - b.timestamp);
}

async function getCurrentMigrations(): Promise<Migration[]> {
  const files = await readdir(migrationsDir);
  return parseMigrations(files);
}

function validateLocalOrder(migrations: Migration[]): boolean {
  let isValid = true;

  for (let i = 1; i < migrations.length; i++) {
    const prev = migrations[i - 1];
    const curr = migrations[i];

    if (curr.timestamp <= prev.timestamp) {
      console.error(`❌ Migration out of order: ${curr.filename}`);
      console.error(
        `   Timestamp ${curr.timestamp} is not greater than ${prev.timestamp} (${prev.filename})`,
      );
      isValid = false;
    }
  }

  return isValid;
}

function validateNoFutureMigrations(migrations: Migration[]): boolean {
  const now = Date.now();
  let isValid = true;

  for (const migration of migrations) {
    if (migration.timestamp > now) {
      console.error(`❌ Migration is in the future: ${migration.filename}`);
      console.error(`   Timestamp ${migration.timestamp} is greater than current time ${now}`);
      isValid = false;
    }
  }

  return isValid;
}

async function main() {
  console.log("🔍 Validating migration order...\n");

  const currentMigrations = await getCurrentMigrations();

  console.log(`Found ${currentMigrations.length} migrations in current worktree`);
  console.log("");

  const localOrderValid = validateLocalOrder(currentMigrations);
  const noFutureMigrations = validateNoFutureMigrations(currentMigrations);

  if (localOrderValid && noFutureMigrations) {
    console.log("✅ All migrations are in correct order and none are in the future");
    process.exit(0);
  } else {
    console.error("\n❌ Migration validation failed");
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("Error validating migrations:", error);
  process.exit(1);
});
