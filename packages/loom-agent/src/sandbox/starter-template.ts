import * as fs from "node:fs/promises";
import * as path from "node:path";
import { findWorkspaceRoot } from "@fifth-door/utils/node";

/** Template file with sandbox path and content */
export interface TemplateFile {
  filename: string;
  content: string;
}

const GAME_TEMPLATE_FILES = [
  "index.ts",
  "state.ts",
  "server/phases.ts",
  "client/index.tsx",
  "client/store.ts",
  "client/styles.css",
];

/** Read all game starter template files */
export async function getStarterTemplateFiles(): Promise<TemplateFile[]> {
  const workspaceRoot = await findWorkspaceRoot();
  const templateDir = path.join(workspaceRoot, "packages/loom-agent/src/sandbox/templates/game");

  return Promise.all(
    GAME_TEMPLATE_FILES.map(async (filename) => {
      const content = await fs.readFile(path.join(templateDir, filename), "utf-8");
      return { filename, content };
    }),
  );
}
