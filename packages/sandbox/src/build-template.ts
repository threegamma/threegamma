import { createHash } from "node:crypto";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import { fileURLToPath } from "node:url";
import { logger } from "@fifth-door/logger";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import { defaultBuildLogger, Template } from "e2b";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dockerfilePath = path.join(__dirname, "dockerfiles", "e2b.Dockerfile");

const TEMPLATE_ALIAS =
  process.env.E2B_TEMPLATE ??
  (process.env.NODE_ENV === "production" ? "fifth-door/sandbox" : "fifth-door/sandbox-dev");
const SANDBOX_WORKSPACE = "/home/user/workspace";
const TEMPLATE_FILES_DIR = "packages/loom-agent/src/sandbox/templates";
const DEPENDENCY_TEMPLATE_FILES = [
  ".npmrc",
  "package.json",
  "pnpm-workspace.yaml",
  "workspace-package.json",
] as const;

async function buildDependencyFingerprint(templatesDir: string): Promise<string> {
  const hash = createHash("sha256");

  for (const relativePath of DEPENDENCY_TEMPLATE_FILES) {
    const content = await fs.readFile(path.join(templatesDir, relativePath), "utf-8");
    hash.update(relativePath);
    hash.update("\n");
    hash.update(content);
    hash.update("\n---\n");
  }

  return hash.digest("hex");
}

function buildWriteFileCommand(destination: string, content: string): string {
  const encoded = Buffer.from(content, "utf-8").toString("base64");
  return `printf '%s' '${encoded}' | base64 -d > ${destination}`;
}

const workspaceRoot = await findWorkspaceRoot();
const templatesDir = path.join(workspaceRoot, TEMPLATE_FILES_DIR);
const dependencyFingerprint = await buildDependencyFingerprint(templatesDir);
const dependencyFiles = await Promise.all(
  DEPENDENCY_TEMPLATE_FILES.map(async (relativePath) => {
    const filePath = path.join(templatesDir, relativePath);
    const content = await fs.readFile(filePath, "utf-8");
    const stat = await fs.stat(filePath);
    return { relativePath, filePath, content, size: stat.size };
  }),
);

logger.info("Prepared sandbox template dependency files", {
  dockerfilePath,
  templatesDir,
  dependencyFiles: dependencyFiles.map(({ relativePath, filePath, size }) => ({
    relativePath,
    filePath,
    size,
  })),
});

const template = Template()
  .fromDockerfile(dockerfilePath)
  .setWorkdir(SANDBOX_WORKSPACE)
  .runCmd([
    buildWriteFileCommand(
      `${SANDBOX_WORKSPACE}/package.json`,
      dependencyFiles.find((file) => file.relativePath === "workspace-package.json")!.content,
    ),
    buildWriteFileCommand(
      `${SANDBOX_WORKSPACE}/pnpm-workspace.yaml`,
      dependencyFiles.find((file) => file.relativePath === "pnpm-workspace.yaml")!.content,
    ),
    buildWriteFileCommand(
      `${SANDBOX_WORKSPACE}/.npmrc`,
      dependencyFiles.find((file) => file.relativePath === ".npmrc")!.content,
    ),
    buildWriteFileCommand(
      `${SANDBOX_WORKSPACE}/game/package.json`,
      dependencyFiles.find((file) => file.relativePath === "package.json")!.content,
    ),
    "pnpm install",
    `printf '%s\\n' '${dependencyFingerprint}' > ${SANDBOX_WORKSPACE}/.loom-dependency-fingerprint`,
    `printf '0\\n' > ${SANDBOX_WORKSPACE}/.loom-dependency-install-status`,
    `printf '%s\\n' '${TEMPLATE_ALIAS}' > ${SANDBOX_WORKSPACE}/.loom-template`,
  ]);

try {
  await Template.build(template, {
    alias: TEMPLATE_ALIAS,
    cpuCount: 2,
    memoryMB: 1024,
    onBuildLogs: defaultBuildLogger({ minLevel: "debug" }),
  });
} catch (error) {
  logger.error("Sandbox template build failed", {
    errorName: error instanceof Error ? error.name : typeof error,
    errorMessage: error instanceof Error ? error.message : String(error),
    errorStack: error instanceof Error ? error.stack : undefined,
    errorProperties:
      error && typeof error === "object"
        ? Object.fromEntries(
            Object.getOwnPropertyNames(error).map((key) => [
              key,
              String((error as Record<string, unknown>)[key]),
            ]),
          )
        : undefined,
    dependencyFiles: dependencyFiles.map(({ relativePath, filePath, size }) => ({
      relativePath,
      filePath,
      size,
    })),
  });
  throw error;
}

console.log(`Template "${TEMPLATE_ALIAS}" built successfully.`);
