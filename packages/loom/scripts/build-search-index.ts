#!/usr/bin/env tsx

import * as fs from "node:fs";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";
import { LoomSearchIndexBuilder } from "../src/search/LoomSearchIndexBuilder";
import { getLocalUri } from "../src/search/lancedb";

interface BuildArgs {
  emergencyHotfix: boolean;
  incremental: boolean;
  exclude: string[];
  clear: boolean;
}

function parseArgs(): BuildArgs {
  const argv = yargs(hideBin(process.argv))
    .command("$0", "Build the Loom search index with embeddings")
    .option("emergency-hotfix", {
      describe: "Emergency hotfix: rebuild and upload index to S3 (use CI for normal uploads)",
      type: "boolean",
      default: false,
    })
    .option("incremental", {
      describe: "Download S3 index and only embed new local game files (requires AWS credentials)",
      type: "boolean",
      alias: "i",
      default: false,
    })
    .option("exclude", {
      describe: "Comma-separated list of game slugs to exclude (incompatible with --incremental)",
      type: "string",
      alias: "e",
    })
    .option("clear", {
      describe: "Clear the local search index to fall back to production S3 index",
      type: "boolean",
      alias: "c",
      default: false,
    })
    .help()
    .example("$0", "Build the search index locally")
    .example("$0 --incremental", "Download S3 index + add new local games")
    .example("$0 --exclude game1,game2", "Build locally excluding specific games")
    .example("$0 --clear", "Clear local index to use production S3 index")
    .example("$0 --emergency-hotfix", "Emergency: rebuild and upload index to S3")
    .parseSync();

  const exclude = argv.exclude ? (argv.exclude as string).split(",").map((s) => s.trim()) : [];

  return {
    emergencyHotfix: argv["emergency-hotfix"] as boolean,
    incremental: argv.incremental as boolean,
    exclude,
    clear: argv.clear as boolean,
  };
}

async function main() {
  try {
    const args = parseArgs();

    if (args.clear) {
      const localUri = await getLocalUri();
      if (fs.existsSync(localUri)) {
        fs.rmSync(localUri, { recursive: true });
        console.log("✅ Local search index cleared. Will now use production S3 index.");
      } else {
        console.log("ℹ️  No local search index found. Already using production S3 index.");
      }
      process.exit(0);
    }

    const builder = new LoomSearchIndexBuilder();

    if (args.emergencyHotfix && args.incremental) {
      console.error("❌ Error: Cannot use --emergency-hotfix and --incremental together");
      process.exit(1);
    }

    if (args.exclude.length > 0 && args.incremental) {
      console.error("❌ Error: Cannot use --exclude and --incremental together");
      process.exit(1);
    }

    if (args.emergencyHotfix) {
      if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
        console.error("❌ Error: AWS credentials required for emergency hotfix");
        console.error("   Set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and AWS_REGION");
        process.exit(1);
      }

      if (!process.env.AWS_REGION) {
        console.error("❌ Error: AWS_REGION environment variable required");
        process.exit(1);
      }

      console.log("⚠️  EMERGENCY HOTFIX: Building and uploading search index to S3...");
      await builder.uploadToS3(args.exclude);
      console.log("✅ Emergency hotfix: Search index uploaded to S3 successfully");
    } else if (args.incremental) {
      if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
        console.error("❌ Error: AWS credentials required for incremental build");
        console.error("   Set AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, and AWS_REGION");
        process.exit(1);
      }

      if (!process.env.AWS_REGION) {
        console.error("❌ Error: AWS_REGION environment variable required");
        process.exit(1);
      }

      console.log("🔄 Building incremental search index (S3 base + local games)...");
      await builder.buildIncremental();
      console.log("✅ Incremental search index built successfully");
    } else {
      console.log("🔧 Building search index locally...");
      await builder.build(args.exclude);
      console.log("✅ Search index built successfully");
    }

    process.exit(0);
  } catch (error) {
    console.error("❌ Error:", error instanceof Error ? error.message : String(error));
    if (error instanceof Error && error.stack) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

main();
