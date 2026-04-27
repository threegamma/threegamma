#!/usr/bin/env tsx

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { createDatabase } from "@fifth-door/db";
import { GameVersionRepository } from "@fifth-door/db/repositories";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

interface PushArgs {
  versionId: number;
  input: string;
}

function parseArgs(): PushArgs {
  const argv = yargs(hideBin(process.argv))
    .command(
      "$0 <version-id> <input>",
      "Push Loom game files from filesystem back to database",
      (yargs) => {
        yargs
          .positional("version-id", {
            describe: "ID of the game_version to update",
            type: "string",
            demandOption: true,
          })
          .positional("input", {
            describe: "Directory containing game files",
            type: "string",
            demandOption: true,
          });
      },
    )
    .help()
    .example("$0 39 tmp/loom/36-v1-connections", "Push files from directory to game_version 39")
    .parseSync();

  const versionIdStr = argv["version-id"] as string;
  const versionId = parseInt(versionIdStr, 10);

  if (Number.isNaN(versionId) || versionId <= 0) {
    console.error("❌ Error: Version ID must be a positive integer");
    process.exit(1);
  }

  return {
    versionId,
    input: argv.input as string,
  };
}

function collectFiles(dir: string, baseDir: string = dir): Record<string, string> {
  const files: Record<string, string> = {};
  const entries = readdirSync(dir);

  for (const entry of entries) {
    const fullPath = join(dir, entry);
    const stat = statSync(fullPath);

    if (stat.isDirectory()) {
      // Recursively collect files from subdirectories
      Object.assign(files, collectFiles(fullPath, baseDir));
    } else if (entry.endsWith(".ts") || entry.endsWith(".md")) {
      // Only include TypeScript and markdown files
      const relativePath = relative(baseDir, fullPath);
      files[relativePath] = readFileSync(fullPath, "utf-8");
    }
  }

  return files;
}

async function pushLoomGame(versionId: number, inputDir: string) {
  console.log(`📤 Pushing files to game version: ${versionId}`);
  console.log(`📁 Reading from: ${inputDir}`);

  const database = createDatabase(
    process.env.DATABASE_URL || "postgresql://localhost:5432/conduit",
  );
  const gameVersionRepository = new GameVersionRepository(database);

  const version = await gameVersionRepository.findById(versionId);
  if (!version) {
    throw new Error(`Game version not found: ${versionId}`);
  }

  if (version.engine !== "loom") {
    throw new Error(`Game version ${versionId} is not a Loom game (engine: ${version.engine})`);
  }

  const files = collectFiles(inputDir);
  const fileNames = Object.keys(files);

  if (fileNames.length === 0) {
    throw new Error(`No .ts or .md files found in ${inputDir}`);
  }

  console.log(`\n📝 Files to push:`);
  for (const filename of fileNames) {
    console.log(`   • ${filename}`);
  }

  await gameVersionRepository.updateActiveVersionFiles(versionId, files);

  console.log(`\n✅ Pushed ${fileNames.length} files to game version ${versionId}`);

  await database.destroy();
}

async function main() {
  try {
    const args = parseArgs();
    await pushLoomGame(args.versionId, args.input);
    process.exit(0);
  } catch (error) {
    console.error("❌ Error:", error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

main();
