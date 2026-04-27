import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { StaleDependenciesError } from "@fifth-door/agent-tools";
import { logger } from "@fifth-door/logger";
import { SANDBOX_WORKSPACE, type SandboxHandle } from "@fifth-door/sandbox";
import { findWorkspaceRoot } from "@fifth-door/utils/node";

const GAME_DIR = `${SANDBOX_WORKSPACE}/game`;
const STATUS_FILE = `${SANDBOX_WORKSPACE}/.loom-dependency-install-status`;
const FINGERPRINT_FILE = `${SANDBOX_WORKSPACE}/.loom-dependency-fingerprint`;
const TEMPLATE_DIR = "packages/loom-agent/src/sandbox/templates";
const DEPENDENCY_TEMPLATE_FILES = [
  ".npmrc",
  "package.json",
  "pnpm-workspace.yaml",
  "workspace-package.json",
] as const;

export { GAME_DIR };
export const DEPENDENCY_INSTALL_STATUS_PATH = STATUS_FILE;
export const DEPENDENCY_FINGERPRINT_PATH = FINGERPRINT_FILE;

export type DependencyInstallState = "running" | "success" | "failed";

export interface DependencyInstallStatus {
  state: DependencyInstallState;
  startedAt: string;
  finishedAt?: string;
  exitCode?: number;
}

let fingerprintPromise: Promise<string> | null = null;

function parseStatus(raw: string): DependencyInstallStatus | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Simple format: "running" or exit code "0"/"1"/etc
  if (trimmed === "running") {
    return { state: "running", startedAt: "" };
  }

  const exitCode = Number.parseInt(trimmed, 10);
  if (!Number.isNaN(exitCode)) {
    return {
      state: exitCode === 0 ? "success" : "failed",
      startedAt: "",
      exitCode,
    };
  }

  // Legacy JSON format
  try {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>;
    const state = parsed.state as string;
    const startedAt = (parsed.startedAt as string) ?? "";
    if (state !== "running" && state !== "success" && state !== "failed") {
      return null;
    }
    const ec =
      typeof parsed.exitCode === "number"
        ? parsed.exitCode
        : parsed.exitCode != null
          ? Number.parseInt(String(parsed.exitCode), 10)
          : undefined;
    return {
      state,
      startedAt,
      finishedAt: parsed.finishedAt as string | undefined,
      exitCode: Number.isNaN(ec ?? NaN) ? undefined : ec,
    };
  } catch {
    return null;
  }
}

async function getExpectedDependencyFingerprint(): Promise<string> {
  if (!fingerprintPromise) {
    fingerprintPromise = (async () => {
      const workspaceRoot = await findWorkspaceRoot();
      const templatesRoot = path.join(workspaceRoot, TEMPLATE_DIR);
      const hash = createHash("sha256");

      for (const relativePath of DEPENDENCY_TEMPLATE_FILES) {
        const content = await fs.readFile(path.join(templatesRoot, relativePath), "utf-8");
        hash.update(relativePath);
        hash.update("\n");
        hash.update(content);
        hash.update("\n---\n");
      }

      return hash.digest("hex");
    })();
  }

  return fingerprintPromise;
}

async function getActualDependencyFingerprint(sandbox: SandboxHandle): Promise<string | null> {
  try {
    const content = await sandbox.readFile(FINGERPRINT_FILE);
    const fingerprint = content.trim();
    return fingerprint.length > 0 ? fingerprint : null;
  } catch {
    return null;
  }
}

async function verifyDependencyFiles(sandbox: SandboxHandle): Promise<boolean> {
  const result = await sandbox.executeCommand(
    [
      `test -f ${GAME_DIR}/package.json`,
      `test -d ${GAME_DIR}/node_modules`,
      `test -d ${SANDBOX_WORKSPACE}/node_modules`,
      `test -x ${GAME_DIR}/node_modules/.bin/eslint`,
      `test -x ${GAME_DIR}/node_modules/.bin/tailwindcss`,
    ].join(" && "),
  );

  return result.exitCode === 0;
}

export async function assertPrebuiltDependenciesInstalled(
  sandbox: SandboxHandle,
  commandName: "typecheck" | "lint",
): Promise<void> {
  const [expectedFingerprint, actualFingerprint, filesReady] = await Promise.all([
    getExpectedDependencyFingerprint(),
    getActualDependencyFingerprint(sandbox),
    verifyDependencyFiles(sandbox),
  ]);
  if (actualFingerprint !== expectedFingerprint || !filesReady) {
    logger.warn("Sandbox prebuilt dependencies are unavailable or stale", {
      commandName,
      expectedFingerprint,
      actualFingerprint,
      filesReady,
    });
    throw new StaleDependenciesError(commandName);
  }
}

/** Read dependency install status from sandbox */
export async function readDependencyInstallStatus(
  sandbox: SandboxHandle,
): Promise<DependencyInstallStatus | null> {
  try {
    const content = await sandbox.readFile(STATUS_FILE);
    const parsed = parseStatus(content);
    if (parsed) {
      return parsed;
    }
  } catch {
    // Fall through to template verification.
  }

  try {
    await assertPrebuiltDependenciesInstalled(sandbox, "typecheck");
    return { state: "success", startedAt: "" };
  } catch {
    return { state: "failed", startedAt: "", exitCode: 1 };
  }
}

/**
 * Verify prebuilt dependencies before running a command that needs node_modules.
 * Returns a CommandResult to surface to the user if the sandbox template is stale; null if ready.
 */
export async function ensureDependenciesInstalled(
  sandbox: SandboxHandle,
  commandName: "typecheck" | "lint",
): Promise<{ stdout: string; stderr: string; exitCode: number } | null> {
  try {
    await assertPrebuiltDependenciesInstalled(sandbox, commandName);
    return null;
  } catch (error) {
    return {
      stdout: "",
      stderr: error instanceof Error ? error.message : String(error),
      exitCode: 1,
    };
  }
}
