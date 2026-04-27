import * as fs from "node:fs/promises";
import * as path from "node:path";
import { logger } from "@fifth-door/logger";
import { SANDBOX_WORKSPACE, type SandboxHandle } from "@fifth-door/sandbox";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import { assertPrebuiltDependenciesInstalled, GAME_DIR } from "./dependencies";
import { getAllFrameworkFiles, getLoomSdkVersion, readFrameworkFile } from "./framework-files";
import { getStarterTemplateFiles } from "./starter-template";

const TEMPLATES_DIR = "packages/loom-agent/src/sandbox/templates";
const ESLINT_CONFIG_PATH = "packages/loom/eslint.games.config.mjs";
const ESLINT_PLUGINS = ["packages/loom/eslint-plugin-game-colors.mjs"];

/** Options for sandbox setup */
export interface SetupOptions {
  /** Patterns to exclude from framework files (e.g., "games/survey-says" for holdout eval) */
  excludePatterns?: string[];
}

/** SDK metadata file: presence means the sandbox is ready, content is the SDK version */
const SDK_METADATA_FILE = `${SANDBOX_WORKSPACE}/.loom-sdk`;

async function getTemplatePath(...segments: string[]): Promise<string> {
  const workspaceRoot = await findWorkspaceRoot();
  return path.join(workspaceRoot, TEMPLATES_DIR, ...segments);
}

async function loadTemplateFile(filename: string): Promise<string> {
  const filePath = await getTemplatePath(filename);
  return fs.readFile(filePath, "utf-8");
}

async function loadFileFromRoot(relativePath: string): Promise<string> {
  const workspaceRoot = await findWorkspaceRoot();
  return fs.readFile(path.join(workspaceRoot, relativePath), "utf-8");
}

/** Check if sandbox is already set up (version file exists with any content) */
export async function isSandboxReady(sandbox: SandboxHandle): Promise<boolean> {
  try {
    const content = await sandbox.readFile(SDK_METADATA_FILE);
    return content.trim().length > 0;
  } catch {
    return false;
  }
}

/** Read the SDK version currently installed in the sandbox, or null if not set up */
export async function getSandboxSdkVersion(sandbox: SandboxHandle): Promise<string | null> {
  try {
    const content = await sandbox.readFile(SDK_METADATA_FILE);
    const version = content.trim();
    return version.length > 0 ? version : null;
  } catch {
    return null;
  }
}

/** Initialize sandbox with Loom framework for agent usage */
export async function setupLoomSandbox(
  sandbox: SandboxHandle,
  options: SetupOptions = {},
): Promise<void> {
  if (await isSandboxReady(sandbox)) {
    logger.info("Loom sandbox already set up, skipping...");
    return;
  }

  const sdkVersion = getLoomSdkVersion();
  let templateAlias: string | undefined;
  try {
    templateAlias = (await sandbox.readFile(`${SANDBOX_WORKSPACE}/.loom-template`)).trim();
  } catch {}
  logger.info("Setting up Loom sandbox...", { sdkVersion, templateAlias });

  const [
    frameworkFiles,
    gamePackageJson,
    gameTsconfig,
    gameEslintConfig,
    eslintPlugins,
    workspacePackageJson,
    pnpmWorkspaceYaml,
    npmrc,
    starterFiles,
  ] = await Promise.all([
    getAllFrameworkFiles({
      excludePatterns: options.excludePatterns,
    }),
    loadTemplateFile("package.json"),
    loadTemplateFile("tsconfig.json"),
    loadFileFromRoot(ESLINT_CONFIG_PATH),
    Promise.all(
      ESLINT_PLUGINS.map(async (p) => ({
        filename: path.basename(p),
        content: await loadFileFromRoot(p),
      })),
    ),
    loadTemplateFile("workspace-package.json"),
    loadTemplateFile("pnpm-workspace.yaml"),
    loadTemplateFile(".npmrc"),
    getStarterTemplateFiles(),
  ]);

  const dirs = new Set<string>();
  for (const f of frameworkFiles) {
    const dir = f.sandboxPath.split("/").slice(0, -1).join("/");
    if (dir && dir.length > 1) dirs.add(dir);
  }
  dirs.add(`${SANDBOX_WORKSPACE}/game/assets`);
  dirs.add(`${SANDBOX_WORKSPACE}/game/scripts`);
  dirs.add(`${SANDBOX_WORKSPACE}/game/server`);
  dirs.add(`${SANDBOX_WORKSPACE}/game/client`);

  const dirList = [...dirs].sort();
  for (let i = 0; i < dirList.length; i += 10) {
    await sandbox.executeCommand(`mkdir -p ${dirList.slice(i, i + 10).join(" ")}`);
  }

  const allFiles: Array<{ path: string; content: string }> = [];

  const frameworkContents = await Promise.all(
    frameworkFiles.map(async (file) => {
      try {
        const content = await readFrameworkFile(file);
        return { path: file.sandboxPath, content };
      } catch (error) {
        logger.warn("Failed to read framework file", { path: file.sandboxPath, error });
        return null;
      }
    }),
  );
  for (const file of frameworkContents) {
    if (file) allFiles.push(file);
  }

  allFiles.push(
    { path: `${SANDBOX_WORKSPACE}/package.json`, content: workspacePackageJson },
    { path: `${SANDBOX_WORKSPACE}/pnpm-workspace.yaml`, content: pnpmWorkspaceYaml },
    { path: `${SANDBOX_WORKSPACE}/.npmrc`, content: npmrc },
    { path: `${SANDBOX_WORKSPACE}/game/package.json`, content: gamePackageJson },
    { path: `${SANDBOX_WORKSPACE}/game/tsconfig.json`, content: gameTsconfig },
    { path: `${SANDBOX_WORKSPACE}/game/eslint.config.mjs`, content: gameEslintConfig },
    ...eslintPlugins.map((p) => ({
      path: `${SANDBOX_WORKSPACE}/game/${p.filename}`,
      content: p.content,
    })),
  );

  const buildScript = await loadTemplateFile("scripts/build.ts");
  allFiles.push({ path: `${SANDBOX_WORKSPACE}/game/scripts/build.ts`, content: buildScript });

  for (const tf of starterFiles) {
    allFiles.push({ path: `${SANDBOX_WORKSPACE}/game/${tf.filename}`, content: tf.content });
  }

  allFiles.push({ path: SDK_METADATA_FILE, content: sdkVersion });

  await sandbox.writeFilesBatch(allFiles);

  await assertPrebuiltDependenciesInstalled(sandbox, "typecheck");

  logger.info("Loom sandbox setup complete", { frameworkFileCount: frameworkFiles.length });
}

/**
 * Force-resync the Loom SDK in an existing sandbox.
 * Deletes the version file so setupLoomSandbox re-pushes all framework files.
 */
export async function resyncLoomSandbox(
  sandbox: SandboxHandle,
  options: SetupOptions = {},
): Promise<string> {
  const oldVersion = await getSandboxSdkVersion(sandbox);
  logger.info("Resyncing Loom sandbox SDK...", { oldVersion });

  await sandbox.deleteFile(SDK_METADATA_FILE);
  await setupLoomSandbox(sandbox, options);

  const newVersion = getLoomSdkVersion();
  logger.info("Loom sandbox SDK resync complete", { oldVersion, newVersion });
  return newVersion;
}

/** Write a rulebook to the game directory */
export async function writeRulebook(sandbox: SandboxHandle, rulebook: string): Promise<void> {
  await sandbox.writeFile(`${GAME_DIR}/RULEBOOK.md`, rulebook);
}

/** Write game files to the sandbox (for resuming sessions) */
export async function writeGameFiles(
  sandbox: SandboxHandle,
  files: Record<string, string>,
): Promise<void> {
  for (const [filePath, content] of Object.entries(files)) {
    const absolutePath = filePath.startsWith("/") ? filePath : `${GAME_DIR}/${filePath}`;
    await sandbox.writeFile(absolutePath, content);
  }
}
