#!/usr/bin/env tsx

/**
 * Test script to verify LanceDB search functionality.
 * Usage: bunx tsx scripts/test-search.ts [query]
 */

import { LoomSearchService } from "../src/search/LoomSearchService";

async function main() {
  const query = process.argv[2] || "how do I create a clickable card";

  console.log("🔍 Testing LanceDB search...\n");
  console.log(`Query: "${query}"\n`);

  const searchService = new LoomSearchService();

  try {
    console.log("Connecting to LanceDB...");
    await searchService.connect();

    const isReady = await searchService.isReady();
    if (!isReady) {
      console.error("❌ Search index not ready. Run 'bun run build-index' first.");
      process.exit(1);
    }

    console.log("✅ Connected to LanceDB");
    console.log(`   API Hash: ${searchService.getApiHash()}`);
    console.log(`   Content Hash: ${searchService.getContentHash()}\n`);

    console.log("Searching...\n");
    const results = await searchService.search(query, { limit: 5, rerank: true });

    if (results.length === 0) {
      console.log("No results found.");
      return;
    }

    console.log(`Found ${results.length} results:\n`);

    for (const [i, result] of results.entries()) {
      console.log(`--- Result ${i + 1} ---`);
      console.log(`File: ${result.file}`);
      console.log(`Type: ${result.type}`);
      console.log(`Score: ${result.score.toFixed(3)}`);
      if (result.metadata) {
        console.log(`Kind: ${result.metadata.kind}`);
        console.log(`Name: ${result.metadata.name}`);
      }
      console.log(`Content preview: ${result.content.slice(0, 200)}...`);
      console.log();
    }

    console.log("✅ Search test completed successfully!");
    process.exit(0);
  } catch (error) {
    console.error("❌ Search test failed:", error);
    process.exit(1);
  }
}

main();
