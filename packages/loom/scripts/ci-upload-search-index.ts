#!/usr/bin/env tsx
/**
 * CI-only script for building and uploading the search index to S3.
 * This script is called by GitHub Actions on merge to main.
 * Do not use this script manually - use `bun run build-index` instead.
 */

import { LoomSearchIndexBuilder } from "../src/search/LoomSearchIndexBuilder";

async function main() {
  if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    console.error("Error: AWS credentials required");
    process.exit(1);
  }

  if (!process.env.AWS_REGION) {
    console.error("Error: AWS_REGION environment variable required");
    process.exit(1);
  }

  console.log("Building and uploading search index to S3...");
  const builder = new LoomSearchIndexBuilder();
  await builder.uploadToS3();
  console.log("Search index uploaded to S3 successfully");
}

main().catch((error) => {
  console.error("Error:", error instanceof Error ? error.message : String(error));
  process.exit(1);
});
