/**
 * Lint golden games with ESLint and APCA contrast checking.
 */

import { execSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { checkContrast, formatViolations } from "../src/validation";

const GAMES_DIR = join(import.meta.dirname, "../src/games");

function readGameFilesFromDisk(gameDir: string): Record<string, string> {
  const files: Record<string, string> = {};

  function walk(dir: string, prefix: string) {
    for (const entry of readdirSync(dir)) {
      const fullPath = join(dir, entry);
      const relativePath = join(prefix, entry);
      const stat = statSync(fullPath);

      if (stat.isDirectory()) {
        walk(fullPath, relativePath);
      } else if (entry.endsWith(".tsx") || entry.endsWith(".ts") || entry.endsWith(".css")) {
        files[relativePath] = readFileSync(fullPath, "utf-8");
      }
    }
  }

  walk(gameDir, "");
  return files;
}

async function main() {
  let exitCode = 0;

  // Run ESLint
  console.log("Running ESLint...");
  try {
    execSync("eslint -c eslint.games.config.mjs src/games/", {
      cwd: join(import.meta.dirname, ".."),
      stdio: "inherit",
    });
    console.log("ESLint: passed\n");
  } catch {
    exitCode = 1;
  }

  // Run contrast check
  console.log("Running contrast check...");
  const games = readdirSync(GAMES_DIR).filter(
    (g) => statSync(join(GAMES_DIR, g)).isDirectory() && g !== "test-harness",
  );

  let totalViolations = 0;

  for (const game of games) {
    const gameDir = join(GAMES_DIR, game);
    const files = readGameFilesFromDisk(gameDir);
    const violations = await checkContrast(files);

    if (violations.length > 0) {
      console.log(`\n${game}:`);
      console.log(formatViolations(violations));
      totalViolations += violations.length;
    }
  }

  if (totalViolations === 0) {
    console.log("Contrast check: passed");
  } else {
    console.log(`\nContrast check: ${totalViolations} violation(s) found`);
    exitCode = 1;
  }

  process.exit(exitCode);
}

main();
