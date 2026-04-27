import * as crypto from "node:crypto";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import type { Game, GameAction, GameState } from "../sdk";

/**
 * Input for the compiler: a map of relative paths to TypeScript source content.
 * Expected structure:
 * - index.ts (entry point, exports game)
 * - state.ts (GameState subclass)
 * - phases.ts (Phase definitions)
 */
interface CompileInput {
  files: Record<string, string>;
  /** Entry point file name (default: "index.ts") */
  entryPoint?: string;
}

/**
 * Result of compilation including source path for worker loading.
 */
export interface CompileResult {
  game: Game<GameState, GameAction>;
  sourcePath: string; // Path to entry point (.ts file)
  buildId: string;
}

/**
 * Writes TypeScript game files to disk for worker loading.
 *
 * No compilation needed - workers use tsx to transpile on-demand.
 * Much faster than esbuild compilation (~100ms vs 500ms-2s).
 */
export class LoomCompiler {
  private tempDir: string | null = null;

  /**
   * Write TypeScript game files and return path to entry point.
   *
   * @param input - The files to write and optional entry point
   * @returns The result with Game and source path
   * @throws If entry point not found or no Game export
   */
  async compile(input: CompileInput): Promise<CompileResult> {
    const { files, entryPoint = "index.ts" } = input;

    const hasBundledEntry = "dist/index.js" in files || "dist/server/index.js" in files;

    if (!hasBundledEntry && !files[entryPoint]) {
      throw new Error(`Entry point "${entryPoint}" not found in files`);
    }

    const tempDir = await this.getTempDir();
    const buildId = crypto.randomBytes(8).toString("hex");
    const buildDir = path.join(tempDir, buildId);
    await fs.mkdir(buildDir, { recursive: true });

    if (hasBundledEntry) {
      // Pre-built bundle: write only the bundle file and import directly
      const bundleFile = files["dist/server/index.js"] ?? files["dist/index.js"];
      const bundlePath = path.join(buildDir, "index.js");
      await fs.writeFile(bundlePath, bundleFile, "utf-8");

      const moduleUrl = `file://${bundlePath}`;
      const module = await import(moduleUrl);
      const game = this.extractGame(module);
      if (!game) {
        throw new Error(
          "No Game found in bundled module exports. " +
            "Expected a default export or named export (gameConfig, game, config).",
        );
      }

      return { game, sourcePath: bundlePath, buildId };
    }

    // Transitional path: compile raw TypeScript files when no persisted bundle is present
    const workspaceRoot = await this.findWorkspaceRoot();
    if (workspaceRoot) {
      const buildNodeModules = path.join(buildDir, "node_modules");
      const fifthDoorDir = path.join(buildNodeModules, "@fifth-door");
      await fs.mkdir(fifthDoorDir, { recursive: true });

      const loomPackage = path.join(workspaceRoot, "packages", "loom");
      try {
        await fs.symlink(loomPackage, path.join(fifthDoorDir, "loom"), "dir");
      } catch {
        // Already exists
      }

      const rootNodeModules = path.join(workspaceRoot, "node_modules");
      try {
        const entries = await fs.readdir(rootNodeModules, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.name.startsWith(".") || entry.name === "@fifth-door") continue;
          const target = path.join(rootNodeModules, entry.name);
          const link = path.join(buildNodeModules, entry.name);
          try {
            await fs.symlink(target, link, entry.isDirectory() ? "dir" : "file");
          } catch {
            // Already exists or failed
          }
        }
      } catch {
        // Failed to read, continue
      }
    }

    for (const [filePath, content] of Object.entries(files)) {
      const fullPath = path.join(buildDir, filePath);
      await fs.mkdir(path.dirname(fullPath), { recursive: true });
      await fs.writeFile(fullPath, content, "utf-8");
    }

    const entryPointPath = path.join(buildDir, entryPoint);
    const moduleUrl = `file://${entryPointPath}`;
    const module = await import(moduleUrl);

    const game = this.extractGame(module);
    if (!game) {
      throw new Error(
        "No Game found in module exports. " +
          "Expected a default export or named export (gameConfig, game, config).",
      );
    }

    return { game, sourcePath: entryPointPath, buildId };
  }

  /**
   * Extract Game from module exports.
   * Looks for default export or common named exports.
   */
  private extractGame(module: Record<string, unknown>): Game<GameState, GameAction> | null {
    // Check default export first
    if (module.default && this.isGame(module.default)) {
      return module.default as Game<GameState, GameAction>;
    }

    // Check common named exports
    const candidates = ["gameConfig", "game", "config"];
    for (const name of candidates) {
      if (module[name] && this.isGame(module[name])) {
        return module[name] as Game<GameState, GameAction>;
      }
    }

    // Search all exports
    for (const [_key, value] of Object.entries(module)) {
      if (this.isGame(value)) {
        return value as Game<GameState, GameAction>;
      }
    }

    return null;
  }

  /**
   * Check if a value looks like a Game.
   */
  private isGame(value: unknown): boolean {
    if (!value || typeof value !== "object") return false;
    const obj = value as Record<string, unknown>;

    // Check for new Game structure (manifest + runtime)
    if (obj.manifest && obj.runtime) {
      const manifest = obj.manifest as Record<string, unknown>;
      const runtime = obj.runtime as Record<string, unknown>;
      return (
        typeof manifest.name === "string" &&
        typeof runtime.phases === "object" &&
        typeof runtime.initialPhase === "string" &&
        typeof runtime.setup === "function"
      );
    }

    return false;
  }

  /**
   * Get or create the temp directory for game sources.
   * Uses system temp directory so tsx watch doesn't restart.
   * Module resolution is handled by symlinks created in each build directory.
   */
  private async getTempDir(): Promise<string> {
    if (!this.tempDir) {
      this.tempDir = process.env.LOOM_GAMES_DIR ?? path.join("/tmp", "loom-games");
      await fs.mkdir(this.tempDir, { recursive: true });
    }
    return this.tempDir;
  }

  /**
   * Find the workspace root by looking for bun.lock.
   */
  private async findWorkspaceRoot(): Promise<string | null> {
    // Try process.cwd() first
    const cwdMarker = path.join(process.cwd(), "bun.lock");
    try {
      await fs.stat(cwdMarker);
      return process.cwd();
    } catch {
      // Not found at cwd
    }

    // Walk up from this file's directory
    let dir = path.dirname(new URL(import.meta.url).pathname);
    while (dir !== path.dirname(dir)) {
      const marker = path.join(dir, "bun.lock");
      try {
        await fs.stat(marker);
        return dir;
      } catch {
        // Not found, continue up
      }
      dir = path.dirname(dir);
    }
    return null;
  }

  /**
   * Clean up game source files by build ID.
   * Can be called when game is no longer needed.
   *
   * @param buildId - Build ID from compile result
   */
  async cleanupSource(buildId: string): Promise<void> {
    const tempDir = await this.getTempDir();
    const buildDir = path.join(tempDir, buildId);

    try {
      await fs.rm(buildDir, { recursive: true, force: true });
    } catch (_error) {
      // Ignore cleanup errors (directory may already be deleted)
    }
  }
}
