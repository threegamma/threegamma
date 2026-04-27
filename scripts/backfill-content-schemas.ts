/**
 * Backfill Content Schemas Script
 *
 * Recompiles games from source files to extract Zod schemas and convert them
 * to JSON Schema format for storage in the database manifest.
 *
 * Usage:
 *   bunx tsx scripts/backfill-content-schemas.ts [--dry-run]
 *
 * Required environment variables:
 *   - DATABASE_URL (default: postgres://conduit:conduit@localhost:65432/conduit)
 */

import { createDatabase, GameRepository, GameVersionRepository } from "@fifth-door/db";
import { logger } from "@fifth-door/logger";
import {
  getExampleGameFiles,
  isExampleGame,
  LoomCompiler,
  serializeContentSchemas,
} from "@fifth-door/loom/compiler";

async function backfillContentSchemas(dryRun = false) {
  logger.info("Starting content schema backfill...");
  logger.info(`Dry run mode: ${dryRun}`);

  const connectionString =
    process.env.DATABASE_URL || "postgres://conduit:conduit@localhost:65432/conduit";
  const database = createDatabase(connectionString);
  const gameRepository = new GameRepository(database);
  const gameVersionRepository = new GameVersionRepository(database);

  const games = await gameRepository.findAll();
  logger.info(`Found ${games.length} games to process`);

  let updated = 0;
  const skipReasons: Record<string, string[]> = {
    noVersion: [],
    noFiles: [],
    noEntryPoint: [],
    compileError: [],
    noContentSchema: [],
  };

  for (const game of games) {
    const gameLabel = `${game.title} (id: ${game.id}, slug: ${game.slug})`;

    // Check if this is an example game (files in filesystem, not DB)
    const isExample = await isExampleGame(game.slug);

    let files: Record<string, string> | null = null;

    if (isExample) {
      try {
        const exampleFiles = await getExampleGameFiles(game.slug);
        files = exampleFiles.files;
      } catch (err) {
        skipReasons.noFiles.push(
          `${gameLabel}: ${err instanceof Error ? err.message : String(err)}`,
        );
        continue;
      }
    } else {
      const version = await gameVersionRepository.findLatestActiveByGameId(game.id);
      if (!version) {
        skipReasons.noVersion.push(gameLabel);
        continue;
      }

      files = version.files as Record<string, string> | null;
      if (!files || Object.keys(files).length === 0) {
        skipReasons.noFiles.push(gameLabel);
        continue;
      }

      // Check for entry point before attempting compile (only for DB-stored games)
      const hasEntryPoint = files["index.ts"] || files["server/index.ts"];
      if (!hasEntryPoint) {
        skipReasons.noEntryPoint.push(gameLabel);
        continue;
      }
    }

    const compiler = new LoomCompiler();
    let buildId: string | undefined;

    try {
      const result = await compiler.compile({ files });
      buildId = result.buildId;
      const liveManifest = result.game.manifest;

      if (!liveManifest.content && !liveManifest.playerContent) {
        skipReasons.noContentSchema.push(gameLabel);
        continue;
      }

      logger.info(`Processing: ${gameLabel}`);

      const serialized = serializeContentSchemas(liveManifest);

      if (dryRun) {
        logger.info(`  [DRY RUN] Would update manifest with serialized content schemas`);
        if (serialized.content) {
          for (const [key, def] of Object.entries(serialized.content)) {
            const jsonSchemaStr = JSON.stringify((def as { jsonSchema: unknown }).jsonSchema);
            logger.info(`    Content type "${key}": ${jsonSchemaStr.slice(0, 100)}...`);
          }
        }
      } else {
        await gameRepository.updateGameMetadata(game.id, {
          manifest: {
            ...serialized,
            leaderboardMode: liveManifest.leaderboardMode ?? "none",
            playStyle: liveManifest.playStyle ?? "standard",
          },
        });
        logger.info(`  Updated manifest with serialized content schemas`);
      }

      updated++;
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      skipReasons.compileError.push(`${gameLabel}: ${errorMsg}`);
    } finally {
      if (buildId) await compiler.cleanupSource(buildId).catch(() => {});
    }
  }

  logger.info("\n=== Backfill complete ===");
  logger.info(`Updated: ${updated}`);

  logger.info("\n=== Skip reasons ===");
  for (const [reason, games] of Object.entries(skipReasons)) {
    if (games.length > 0) {
      logger.info(`\n${reason} (${games.length}):`);
      for (const g of games) {
        logger.info(`  - ${g}`);
      }
    }
  }

  await database.destroy();
}

const dryRun = process.argv.includes("--dry-run");

backfillContentSchemas(dryRun)
  .then(() => {
    logger.info("Script completed successfully");
    process.exit(0);
  })
  .catch((error) => {
    logger.error("Script failed:", {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
    process.exit(1);
  });
