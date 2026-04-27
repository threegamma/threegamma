import type { Dirent } from "node:fs";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { LOOM_SDK_VERSION } from "@fifth-door/loom";
import { getExcludedGameSlugs } from "@fifth-door/loom/compiler";
import { SANDBOX_WORKSPACE } from "@fifth-door/sandbox";
import { findWorkspaceRoot } from "@fifth-door/utils/node";

/** File to be written to sandbox */
export interface FrameworkFile {
  sandboxPath: string;
  localPath: string;
}

/** Get the current SDK version */
export function getLoomSdkVersion(): string {
  return LOOM_SDK_VERSION;
}

/** Returns false for files that should not appear in the agent sandbox. */
function shouldIncludeFile(name: string): boolean {
  // JSON files contain test data (data.json) the agent shouldn't see
  if (path.extname(name).toLowerCase() === ".json") return false;
  // CLAUDE.md files are symlinks of AGENTS.md — avoid duplicates
  if (name === "CLAUDE.md") return false;
  return true;
}

/** Recursively get all files in a directory */
async function getFilesRecursively(dir: string): Promise<string[]> {
  let entries: Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }

  const files: string[] = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      files.push(...(await getFilesRecursively(fullPath)));
    } else if (shouldIncludeFile(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

/** Get all files from a directory recursively, mapped to sandbox paths */
async function getDirectoryFiles(localDir: string, packagesRoot: string): Promise<FrameworkFile[]> {
  const files = await getFilesRecursively(localDir);
  return files.map((localPath) => ({
    localPath,
    sandboxPath: path.join(SANDBOX_WORKSPACE, path.relative(packagesRoot, localPath)),
  }));
}

/** Include a single file if it exists */
async function getSingleFile(localPath: string, sandboxPath: string): Promise<FrameworkFile[]> {
  try {
    await fs.access(localPath);
    return [{ localPath, sandboxPath }];
  } catch {
    return [];
  }
}

/** Options for getting framework files */
export interface FrameworkFilesOptions {
  /** Patterns to exclude from framework files (e.g., "games/survey-says" to exclude that game) */
  excludePatterns?: string[];
}

function isExcludedGameFile(sandboxPath: string, excludedSlugs: string[]): boolean {
  const normalizedPath = sandboxPath.replace(/\\/g, "/");
  const match = normalizedPath.match(/\/games\/([^/]+)\//);
  if (!match) return false;
  return excludedSlugs.includes(match[1]);
}

/**
 * Collect all framework files for the agent sandbox.
 *
 * Four sources:
 * 1. SDK — types, services, data utilities, docs (loom/src/sdk/**)
 * 2. Example games — reference implementations (loom/src/games/**)
 * 3. Client SDK — React components, hooks, styles, docs (loom-client/)
 * 4. Events — shared wire protocol types (loom-events/src/**)
 */
export async function getAllFrameworkFiles(
  options: FrameworkFilesOptions = {},
): Promise<FrameworkFile[]> {
  const workspaceRoot = await findWorkspaceRoot();
  const packagesRoot = path.join(workspaceRoot, "packages");
  const loomRoot = path.join(packagesRoot, "loom");
  const loomClientRoot = path.join(packagesRoot, "loom-client");
  const loomEventsRoot = path.join(packagesRoot, "loom-events");
  const { excludePatterns = [] } = options;
  const excludedSlugs = getExcludedGameSlugs();

  const [sdkFiles, gameFiles, clientSrcFiles, clientDocs, eventsSrcFiles] = await Promise.all([
    getDirectoryFiles(path.join(loomRoot, "src/sdk"), packagesRoot),
    getDirectoryFiles(path.join(loomRoot, "src/games"), packagesRoot),
    getDirectoryFiles(path.join(loomClientRoot, "src"), packagesRoot),
    getSingleFile(
      path.join(loomClientRoot, "AGENTS.md"),
      path.join(SANDBOX_WORKSPACE, "loom-client/AGENTS.md"),
    ),
    getDirectoryFiles(path.join(loomEventsRoot, "src"), packagesRoot),
  ]);

  let allFiles = [...sdkFiles, ...gameFiles, ...clientSrcFiles, ...clientDocs, ...eventsSrcFiles];

  allFiles = allFiles.filter((file) => !isExcludedGameFile(file.sandboxPath, excludedSlugs));

  if (excludePatterns.length > 0) {
    allFiles = allFiles.filter((file) => {
      const normalizedPath = file.sandboxPath.replace(/\\/g, "/");
      return !excludePatterns.some((pattern) => normalizedPath.includes(pattern));
    });
  }

  return allFiles;
}

/**
 * Transform relative imports in example games to use @fifth-door/loom.
 */
function transformExampleImports(content: string, filePath: string): string {
  if (!filePath.includes("/loom/")) {
    return content;
  }

  return content.replace(/from\s+["'](?:\.\.\/)+sdk(?:\/[^"']+)?["']/g, 'from "@fifth-door/loom"');
}

/** Read a framework file's content */
export async function readFrameworkFile(file: FrameworkFile): Promise<string> {
  const content = await fs.readFile(file.localPath, "utf-8");
  return transformExampleImports(content, file.sandboxPath);
}
