import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import type { Screenshot } from "../game-generation/faithfulness/types";

/**
 * Create a timestamped output directory under `tmp/loom/`.
 * @param prefix — directory name prefix, e.g. "game-gen-eval"
 */
export async function createEvalRunDir(prefix: string): Promise<string> {
  const root = await findWorkspaceRoot();
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const runDir = join(root, "tmp/loom", `${prefix}-${timestamp}`);
  mkdirSync(runDir, { recursive: true });
  return runDir;
}

/**
 * Save game files to `{runDir}/{slug}/`.
 * Creates nested directories as needed for files with path separators.
 */
export function saveGameFiles(runDir: string, slug: string, files: Record<string, string>): string {
  const exportPath = join(runDir, slug);
  mkdirSync(exportPath, { recursive: true });

  for (const [filename, content] of Object.entries(files)) {
    const filePath = join(exportPath, filename);
    mkdirSync(dirname(filePath), { recursive: true });
    writeFileSync(filePath, content, "utf-8");
  }

  return exportPath;
}

/**
 * Save screenshots as PNGs to `{exportPath}/screenshots/`.
 * Returns relative paths (from evalRunDir) for metadata references.
 */
export function saveScreenshots(exportPath: string, screenshots: Screenshot[]): string[] {
  const dir = join(exportPath, "screenshots");
  mkdirSync(dir, { recursive: true });

  return screenshots.map((s, i) => {
    const filename = `${i + 1}-player${s.playerId}-${s.label.replace(/\s+/g, "_")}.png`;
    const filePath = join(dir, filename);
    writeFileSync(filePath, Buffer.from(s.base64, "base64"));
    return filePath;
  });
}
