import * as crypto from "node:crypto";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { findWorkspaceRoot } from "@fifth-door/utils/node";

interface SourceHashOptions {
  loomRoot?: string;
}

interface SourceHashes {
  apiHash: string;
  contentHash: string;
}

/** Recursively get all files with given extensions */
async function getFilesRecursively(dir: string, extensions: string[]): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      files.push(...(await getFilesRecursively(fullPath, extensions)));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      if (entry.name === "AGENTS.md" || entry.name === "CLAUDE.md") continue;
      files.push(fullPath);
    }
  }

  return files;
}

async function hashFiles(files: string[], loomRoot: string): Promise<string> {
  const sortedFiles = [...files].sort();
  const hash = crypto.createHash("sha256");

  for (const file of sortedFiles) {
    const content = await fs.readFile(file, "utf-8");
    const relativePath = path.relative(loomRoot, file);
    hash.update(`${relativePath}:${content}`);
  }

  return hash.digest("hex").slice(0, 16);
}

/** Compute hash of SDK + client SDK + chunk.ts (determines S3 folder versioning) */
export async function computeApiHash(options: SourceHashOptions = {}): Promise<string> {
  const workspaceRoot = await findWorkspaceRoot();
  const loomRoot = options.loomRoot ?? path.join(workspaceRoot, "packages/loom");
  const loomClientRoot = path.join(workspaceRoot, "packages/loom-client");

  const sdkFiles = await getFilesRecursively(path.join(loomRoot, "src/sdk"), [".ts"]);
  const clientSdkFiles = await getFilesRecursively(path.join(loomClientRoot, "src"), [
    ".ts",
    ".tsx",
  ]);
  const chunkingLogicFile = path.join(loomRoot, "src/search/chunk.ts");

  return hashFiles([...sdkFiles, ...clientSdkFiles, chunkingLogicFile], workspaceRoot);
}

/** Compute hash of games + client SDK (tracks embedded content) */
export async function computeContentHash(options: SourceHashOptions = {}): Promise<string> {
  const workspaceRoot = await findWorkspaceRoot();
  const loomRoot = options.loomRoot ?? path.join(workspaceRoot, "packages/loom");
  const loomClientRoot = path.join(workspaceRoot, "packages/loom-client");

  const gameFiles = await getFilesRecursively(path.join(loomRoot, "src/games"), [
    ".ts",
    ".tsx",
    ".md",
  ]);
  const clientSdkFiles = await getFilesRecursively(path.join(loomClientRoot, "src"), [
    ".ts",
    ".tsx",
    ".md",
  ]);

  return hashFiles([...gameFiles, ...clientSdkFiles], workspaceRoot);
}

/** Compute both API and content hashes */
export async function computeSourceHashes(options: SourceHashOptions = {}): Promise<SourceHashes> {
  const [apiHash, contentHash] = await Promise.all([
    computeApiHash(options),
    computeContentHash(options),
  ]);

  return { apiHash, contentHash };
}
