import * as crypto from "node:crypto";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as url from "node:url";
import type { GameRepository, GameVersionRepository } from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import { LoomCompiler, serializeContentSchemas } from "@fifth-door/loom/compiler";
import * as esbuild from "esbuild";
import { type ObjectLiteralExpression, Project, type SourceFile, SyntaxKind } from "ts-morph";

// Derive SDK path from this file's location rather than relying on process.cwd().
// packages/api/src/services/ → packages/ → workspace root
const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const LOOM_SDK_CORE = path.resolve(__dirname, "../../../loom/src/sdk/core/index.ts");

/**
 * AST-based editing of GameManifest properties in game source code.
 *
 * Provides deterministic, collision-free updates to manifest fields
 * (theme, primaryColor, name, player counts, etc.) without invoking
 * the game-creation agent. After editing source, rebuilds the server
 * bundle and syncs the DB manifest.
 */
export class ManifestEditor {
  constructor(
    private gameRepository: GameRepository,
    private gameVersionRepository: GameVersionRepository,
  ) {}

  /**
   * Update a scalar manifest property in the game's source code,
   * rebuild the server bundle, and update the DB.
   */
  async updateProperty(
    gameId: number,
    property: string,
    value: string | number | boolean,
  ): Promise<void> {
    const game = await this.gameRepository.findById(gameId);
    const draftVersion = await this.gameVersionRepository.ensureDraftVersion(
      gameId,
      game?.publishedGameVersionId ?? null,
    );
    if (!draftVersion) throw new Error(`No active version found for game ${gameId}`);

    const files = (draftVersion.files as Record<string, string>) ?? {};
    if (Object.keys(files).length === 0) throw new Error(`No source files for game ${gameId}`);

    const entryFile = findManifestFile(files);
    const updatedSource = updateManifestInSource(files[entryFile], property, value);
    const updatedFiles = { ...files, [entryFile]: updatedSource };
    const rebuiltFiles = await rebuildServerBundle(updatedFiles, entryFile);

    await this.gameVersionRepository.updateVersion(draftVersion.id, { files: rebuiltFiles });
    await this.syncManifestToDb(gameId, rebuiltFiles);

    logger.info("Manifest property updated", { gameId, property, value });
  }

  /**
   * Read the current value of a manifest property from source.
   */
  async readProperty(gameId: number, property: string): Promise<string | number | boolean | null> {
    const version = await this.gameVersionRepository.findLatestActiveByGameId(gameId);
    if (!version) return null;

    const files = (version.files as Record<string, string>) ?? {};
    try {
      const entryFile = findManifestFile(files);
      return readManifestProperty(files[entryFile], property);
    } catch (err) {
      logger.warn("Failed to read manifest property", { gameId, property, error: String(err) });
      return null;
    }
  }

  private async syncManifestToDb(gameId: number, files: Record<string, string>): Promise<void> {
    const compiler = new LoomCompiler();
    let buildId: string | undefined;
    try {
      const result = await compiler.compile({ files });
      buildId = result.buildId;
      const manifest = result.game.manifest;
      const serialized = serializeContentSchemas(manifest);

      await this.gameRepository.updateGameMetadata(gameId, {
        manifest: {
          ...serialized,
          leaderboardMode: manifest.leaderboardMode ?? "none",
          playStyle: manifest.playStyle ?? "standard",
        },
      });
    } finally {
      if (buildId) await compiler.cleanupSource(buildId).catch(() => {});
    }
  }
}

// ---------------------------------------------------------------------------
// Entry file resolution
// ---------------------------------------------------------------------------

/** Candidate files that contain the Game definition with manifest. */
const MANIFEST_CANDIDATES = ["server/index.ts", "index.ts"] as const;

/**
 * Find the source file containing the Game manifest.
 * Agent-generated games use server/index.ts; example games use index.ts.
 */
function findManifestFile(files: Record<string, string>): string {
  for (const candidate of MANIFEST_CANDIDATES) {
    const content = files[candidate];
    if (!content) continue;
    if (content.includes("manifest:") && content.includes("runtime:")) return candidate;
  }
  throw new Error(`No manifest file found. Expected one of: ${MANIFEST_CANDIDATES.join(", ")}`);
}

// ---------------------------------------------------------------------------
// AST helpers (ts-morph)
// ---------------------------------------------------------------------------

/**
 * Find the `manifest` object literal inside a Game definition.
 * Looks for `{ manifest: { ... }, runtime: { ... } }` — the standard Game shape.
 */
function findManifestObject(sourceFile: SourceFile): ObjectLiteralExpression {
  for (const obj of sourceFile.getDescendantsOfKind(SyntaxKind.ObjectLiteralExpression)) {
    const hasManifest = obj.getProperty("manifest");
    const hasRuntime = obj.getProperty("runtime");
    if (!hasManifest || !hasRuntime) continue;

    const init = hasManifest
      .asKind(SyntaxKind.PropertyAssignment)
      ?.getInitializerIfKind(SyntaxKind.ObjectLiteralExpression);
    if (init) return init;
  }
  throw new Error("Could not find manifest object in game source");
}

function updateManifestInSource(
  source: string,
  property: string,
  value: string | number | boolean,
): string {
  const project = new Project({ useInMemoryFileSystem: true });
  const sourceFile = project.createSourceFile("index.ts", source);
  const manifest = findManifestObject(sourceFile);
  const prop = manifest.getProperty(property);

  const literal = typeof value === "string" ? `"${value}"` : String(value);

  if (prop?.isKind(SyntaxKind.PropertyAssignment)) {
    prop.setInitializer(literal);
  } else {
    manifest.addPropertyAssignment({ name: property, initializer: literal });
  }

  return sourceFile.getFullText();
}

function readManifestProperty(source: string, property: string): string | number | boolean | null {
  const project = new Project({ useInMemoryFileSystem: true });
  const sourceFile = project.createSourceFile("index.ts", source);
  const manifest = findManifestObject(sourceFile);
  const prop = manifest.getProperty(property);

  if (!prop?.isKind(SyntaxKind.PropertyAssignment)) return null;

  const init = prop.getInitializer();
  if (!init) return null;

  const text = init.getText();
  if (text.startsWith('"') && text.endsWith('"')) return text.slice(1, -1);
  if (!Number.isNaN(Number(text))) return Number(text);
  if (text === "true") return true;
  if (text === "false") return false;
  logger.warn("Unparseable manifest property value", { property, text });
  return null;
}

// ---------------------------------------------------------------------------
// Server bundle rebuild (esbuild)
// ---------------------------------------------------------------------------

/**
 * Rebuild the server-side JS bundle from source TS files.
 * Client bundles (dist/client/*) are preserved unchanged — manifest edits
 * don't affect client code.
 */
async function rebuildServerBundle(
  files: Record<string, string>,
  entryFile: string,
): Promise<Record<string, string>> {
  const buildId = crypto.randomBytes(8).toString("hex");
  const tempDir = path.join(os.tmpdir(), `manifest-edit-${buildId}`);
  await fs.mkdir(tempDir, { recursive: true });

  try {
    // Write source files (skip existing dist/)
    for (const [filePath, content] of Object.entries(files)) {
      if (filePath.startsWith("dist/")) continue;
      const fullPath = path.join(tempDir, filePath);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, content, "utf-8");
    }

    const outfile = entryFile === "server/index.ts" ? "dist/server/index.js" : "dist/index.js";
    const outPath = path.join(tempDir, outfile);
    await fs.mkdir(path.dirname(outPath), { recursive: true });

    await esbuild.build({
      entryPoints: [path.join(tempDir, entryFile)],
      bundle: true,
      outfile: outPath,
      format: "esm",
      platform: "node",
      logLevel: "warning",
      alias: { "@fifth-door/loom": LOOM_SDK_CORE },
    });

    const bundle = await fs.readFile(outPath, "utf-8");

    const result = { ...files };
    result[outfile] = bundle;
    return result;
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {});
  }
}
