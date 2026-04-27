import { promises as fs } from "node:fs";
import { dirname, join } from "node:path";

/**
 * Find workspace root directory by looking for package.json with workspaces or name "conduit"
 */
export async function findWorkspaceRoot(): Promise<string> {
  let currentDir = process.cwd();

  while (currentDir !== "/" && currentDir !== dirname(currentDir)) {
    try {
      const packageJsonPath = join(currentDir, "package.json");
      const packageJson = JSON.parse(await fs.readFile(packageJsonPath, "utf-8"));

      if (packageJson.workspaces || packageJson.name === "conduit") {
        return currentDir;
      }
    } catch {
      // Continue searching
    }

    currentDir = dirname(currentDir);
  }

  throw new Error("Could not find workspace root directory");
}
