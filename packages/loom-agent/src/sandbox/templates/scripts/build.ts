#!/usr/bin/env tsx
/**
 * Build script for React-mode Loom games.
 * Bundles server + client with esbuild, generates Tailwind CSS.
 */
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { execFileSync } from "node:child_process";

const GAME_DIR = path.resolve(process.cwd());
const WORKSPACE = path.dirname(GAME_DIR);
const LOOM = path.join(WORKSPACE, "loom/src/sdk/core/index.ts");
const LOOM_CLIENT = path.join(WORKSPACE, "loom-client/src/index.ts");
const LOOM_EVENTS = path.join(WORKSPACE, "loom-events/src/index.ts");

async function build(): Promise<void> {
  await fs.mkdir(path.join(GAME_DIR, "dist", "client"), { recursive: true });
  await fs.mkdir(path.join(GAME_DIR, "dist", "server"), { recursive: true });

  // Symlink workspace node_modules so loom-client source (outside game/) can resolve deps
  const wsNodeModules = path.join(WORKSPACE, "node_modules");
  try {
    await fs.access(wsNodeModules);
  } catch {
    await fs.symlink(path.join(GAME_DIR, "node_modules"), wsNodeModules, "dir");
  }

  const esbuild = (args: string[]) =>
    execFileSync("esbuild", args, {
      cwd: GAME_DIR,
      stdio: "inherit",
    });

  // Server bundle
  esbuild([
    "index.ts",
    "--bundle",
    "--outfile=dist/server/index.js",
    "--format=esm",
    "--platform=node",
    `--alias:@fifth-door/loom=${LOOM}`,
    `--alias:@fifth-door/loom-client=${LOOM_CLIENT}`,
    `--alias:@fifth-door/loom-events=${LOOM_EVENTS}`,
  ]);

  // Client entry + bundle
  const entryContent = [
    'import GameComponent from "./client/index";',
    'import { iframeMount } from "@fifth-door/loom-client";',
    "iframeMount(GameComponent);",
  ].join("\n");
  const entryPath = path.join(GAME_DIR, "__entry.client.tsx");
  await fs.writeFile(entryPath, entryContent, "utf-8");

  try {
    esbuild([
      "__entry.client.tsx",
      "--bundle",
      "--outfile=dist/client/index.js",
      "--format=cjs",
      "--platform=browser",
      "--jsx=automatic",
      `--alias:@fifth-door/loom=${LOOM}`,
      `--alias:@fifth-door/loom-client=${LOOM_CLIENT}`,
      `--alias:@fifth-door/loom-events=${LOOM_EVENTS}`,
    ]);

    // Tailwind CSS
    const tailwindInput = [
      '@import "tailwindcss";',
      '@source "./client";',
      '@source "../loom-client/src";',
      '@import "../loom-client/src/styles.css";',
    ];
    const stylesPath = path.join(GAME_DIR, "client/styles.css");
    const gameStyles = await fs.readFile(stylesPath, "utf-8").catch(() => "");
    if (gameStyles) {
      // Inline game CSS content directly, stripping any @import directives the agent
      // may have added — they're always redundant since we handle all imports above.
      tailwindInput.push(gameStyles.replace(/@import\s+[^;]+;/g, ""));
    }
    const tailwindInputPath = path.join(GAME_DIR, "__tailwind.input.css");
    await fs.writeFile(tailwindInputPath, tailwindInput.join("\n") + "\n", "utf-8");

    execFileSync(
      path.join(GAME_DIR, "node_modules/.bin/tailwindcss"),
      ["-i", "__tailwind.input.css", "-o", "dist/client/styles.css"],
      { cwd: GAME_DIR, stdio: "inherit" },
    );
  } finally {
    await fs.rm(entryPath, { force: true });
    await fs.rm(path.join(GAME_DIR, "__tailwind.input.css"), { force: true });
  }
}

build().catch((err) => {
  console.error(err);
  process.exit(1);
});
