import { cleanupTemplateDatabase, ensureTemplateDatabase } from "./test-database";

export async function setup() {
  // Skip database setup if DATABASE_URL is not set
  if (!process.env.DATABASE_URL) {
    console.log("Skipping test database setup: DATABASE_URL not set");
    return;
  }

  // Set up test environment variables
  process.env.OPENAI_API_KEY = "test-openai-key";
  process.env.ANTHROPIC_API_KEY = "test-anthropic-key";
  process.env.OPENROUTER_API_KEY = "test-openrouter-key";
  process.env.GROQ_API_KEY = "test-groq-key";
  process.env.BETTER_AUTH_SECRET = "test-better-auth-secret";

  // Ensure template database is created before any tests run
  await ensureTemplateDatabase();
}

export async function teardown() {
  // Skip cleanup if DATABASE_URL is not set
  if (!process.env.DATABASE_URL) {
    return;
  }

  // Clean up template database after all tests are done
  await cleanupTemplateDatabase();
}
