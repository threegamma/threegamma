import { logger } from "@fifth-door/logger";
import { SANDBOX_WORKSPACE, type SandboxHandle } from "@fifth-door/sandbox";

export const GAME_DIR = `${SANDBOX_WORKSPACE}/game`;

/** Read all game files from the sandbox (excludes node_modules) */
export async function readGameFiles(sandbox: SandboxHandle): Promise<Record<string, string>> {
  const result = await sandbox.executeCommand(
    `find ${GAME_DIR} -path '*/node_modules' -prune -o -path '*/dist' -prune -o \\( -name '*.ts' -o -name '*.tsx' -o -name '*.css' \\) -type f -print 2>/dev/null || true`,
  );

  if (!result.stdout.trim()) return {};

  const files: Record<string, string> = {};
  const filePaths = result.stdout.trim().split("\n").filter(Boolean);

  for (const filePath of filePaths) {
    if (!filePath.startsWith(`${GAME_DIR}/`)) continue;
    try {
      const content = await sandbox.readFile(filePath);
      files[filePath.slice(GAME_DIR.length + 1)] = content;
    } catch {
      logger.warn("Failed to read game file", { filePath });
    }
  }

  return files;
}
