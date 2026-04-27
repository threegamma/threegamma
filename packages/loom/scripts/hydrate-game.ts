#!/usr/bin/env tsx

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createDatabase } from "@fifth-door/db";
import {
  ConversationRepository,
  GameRepository,
  GameVersionRepository,
} from "@fifth-door/db/repositories";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import yargs from "yargs";
import { hideBin } from "yargs/helpers";

interface HydrateArgs {
  versionId?: number;
  latest?: boolean;
  sessionId?: number;
  output?: string;
  envVar?: string;
}

function getDatabaseUrl(envVarName: string): string {
  const url = process.env[envVarName];

  if (!url) {
    throw new Error(
      `Environment variable ${envVarName} is not set. ` +
        `Either set it or use -e to specify a different variable.`,
    );
  }

  return url;
}

function ensureSslMode(connectionString: string): string {
  const isLocalhost = /localhost|127\.0\.0\.1/i.test(connectionString);

  if (isLocalhost) {
    return connectionString;
  }

  if (connectionString.includes("sslmode=")) {
    return connectionString;
  }

  const separator = connectionString.includes("?") ? "&" : "?";
  return `${connectionString}${separator}sslmode=require`;
}

function parseArgs(): HydrateArgs {
  const argv = yargs(hideBin(process.argv))
    .command(
      "$0 [version-id]",
      "Hydrate a Loom game's files from the database to filesystem",
      (yargs) => {
        yargs.positional("version-id", {
          describe: "ID of the game_version to hydrate",
          type: "string",
        });
      },
    )
    .option("latest", {
      describe: "Hydrate the most recently updated Loom game version",
      type: "boolean",
      alias: "l",
      default: false,
    })
    .option("session", {
      describe: "Session ID to find the latest game version from",
      type: "number",
      alias: "s",
    })
    .option("env", {
      describe: "Environment variable name for database URL (default: DATABASE_URL)",
      type: "string",
      alias: "e",
      default: "DATABASE_URL",
    })
    .option("output", {
      describe: "Custom output directory path (default: tmp/loom/<game_id>-v<version>)",
      type: "string",
      alias: "o",
    })
    .help()
    .example("$0 21", "Hydrate game_version with ID 21")
    .example("$0 -l", "Hydrate the latest Loom game version")
    .example("$0 -s 123", "Hydrate latest version from session 123")
    .example("$0 -e PROD_DATABASE_URL -s 123", "Use PROD_DATABASE_URL env var")
    .example("$0 21 --output ./my-game", "Hydrate to custom directory")
    .parseSync();

  const latest = argv.latest as boolean;
  const sessionId = argv.session as number | undefined;
  const versionIdStr = argv["version-id"] as string | undefined;

  if (!latest && !versionIdStr && !sessionId) {
    console.error("❌ Error: Provide a version ID, session ID (-s), or use -l/--latest");
    process.exit(1);
  }

  if ([latest, !!versionIdStr, !!sessionId].filter(Boolean).length > 1) {
    console.error("❌ Error: Provide only one of: version ID, -s/--session, or -l/--latest");
    process.exit(1);
  }

  let versionId: number | undefined;
  if (versionIdStr) {
    versionId = parseInt(versionIdStr, 10);
    if (Number.isNaN(versionId) || versionId <= 0) {
      console.error("❌ Error: Version ID must be a positive integer");
      process.exit(1);
    }
  }

  return {
    versionId,
    latest,
    sessionId,
    output: argv.output as string | undefined,
    envVar: argv.env as string,
  };
}

async function hydrateLoomGame(versionId: number, envVar: string, customOutput?: string) {
  console.log(`🎮 Hydrating Loom game version: ${versionId}`);

  const connectionString = ensureSslMode(getDatabaseUrl(envVar));
  const database = createDatabase(connectionString);
  const gameVersionRepository = new GameVersionRepository(database);
  const gameRepository = new GameRepository(database);

  const version = await gameVersionRepository.findById(versionId);
  if (!version) {
    throw new Error(`Game version not found: ${versionId}`);
  }

  if (version.engine !== "loom") {
    throw new Error(`Game version ${versionId} is not a Loom game (engine: ${version.engine})`);
  }

  const filesResult = await gameVersionRepository.findFilesById(versionId);
  const files = filesResult?.files as Record<string, string> | null;

  if (!files || Object.keys(files).length === 0) {
    throw new Error(`No files found for game version ${versionId}`);
  }

  const game = await gameRepository.findById(version.gameId);
  const gameTitle = game?.title || "unknown";

  let exportPath: string;
  if (customOutput) {
    exportPath = customOutput;
  } else {
    const workspaceRoot = await findWorkspaceRoot();
    const sanitizedTitle = gameTitle.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    exportPath = join(
      workspaceRoot,
      "tmp/loom",
      `${version.gameId}-v${version.version}-${sanitizedTitle}`,
    );
  }

  mkdirSync(exportPath, { recursive: true });

  console.log(`📁 Writing to: ${exportPath}`);

  const filesWritten: string[] = [];
  for (const [filename, content] of Object.entries(files)) {
    const filePath = join(exportPath, filename);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, content, "utf-8");
    filesWritten.push(filename);
    console.log(`   ✅ ${filename}`);
  }

  console.log(`\n🎉 Hydrated "${gameTitle}" (game ${version.gameId}, version ${version.version})`);
  console.log(`   ${filesWritten.length} files written to ${exportPath}`);

  await database.destroy();
}

async function main() {
  try {
    const args = parseArgs();

    const envVar = args.envVar || "DATABASE_URL";

    let versionId: number;
    if (args.latest) {
      console.log("🔍 Finding the latest Loom game version...");
      const connectionString = ensureSslMode(getDatabaseUrl(envVar));
      const database = createDatabase(connectionString);
      const result = await database
        .selectFrom("gameVersions")
        .select(["id", "gameId", "version"])
        .where("engine", "=", "loom")
        .orderBy("updatedAt", "desc")
        .limit(1)
        .executeTakeFirst();

      await database.destroy();

      if (!result) {
        throw new Error("No Loom game versions found in the database");
      }

      versionId = result.id;
      console.log(
        `✅ Using latest: version ${result.version} of game ${result.gameId} (version ID: ${versionId})`,
      );
    } else if (args.sessionId) {
      console.log(`🔍 Finding latest game version from session ${args.sessionId}...`);
      const connectionString = ensureSslMode(getDatabaseUrl(envVar));
      const database = createDatabase(connectionString);
      const conversationRepository = new ConversationRepository(database);

      const conversation = await conversationRepository.findById(args.sessionId);
      if (!conversation) {
        throw new Error(`Session ${args.sessionId} not found`);
      }

      if (!conversation.gameId) {
        throw new Error(`Session ${args.sessionId} is not linked to a game`);
      }

      const result = await database
        .selectFrom("gameVersions")
        .select(["id", "gameId", "version"])
        .where("gameId", "=", conversation.gameId)
        .where("engine", "=", "loom")
        .orderBy("version", "desc")
        .limit(1)
        .executeTakeFirst();

      await database.destroy();

      if (!result) {
        throw new Error(`No Loom game versions found for game ${conversation.gameId}`);
      }

      versionId = result.id;
      console.log(
        `✅ Using latest from session: version ${result.version} of game ${result.gameId} (version ID: ${versionId})`,
      );
    } else {
      versionId = args.versionId!;
    }

    await hydrateLoomGame(versionId, envVar, args.output);
    process.exit(0);
  } catch (error) {
    console.error("❌ Error:", error instanceof Error ? error.message : String(error));
    process.exit(1);
  }
}

main();
