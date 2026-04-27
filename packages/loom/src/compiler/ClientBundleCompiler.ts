import * as crypto from "node:crypto";
import * as fs from "node:fs/promises";
import { createRequire } from "node:module";
import * as os from "node:os";
import * as path from "node:path";
import * as url from "node:url";
import { logger } from "@fifth-door/logger";
import { Scanner } from "@tailwindcss/oxide";
import * as esbuild from "esbuild";
import { compile } from "tailwindcss";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
const TAILWINDCSS_INDEX = path.join(
  path.dirname(require.resolve("tailwindcss/package.json")),
  "index.css",
);
// packages/loom/src/compiler → packages/loom/src → packages/loom/node_modules
const LOOM_NODE_MODULES = path.resolve(__dirname, "../../node_modules");
// packages/loom/src/compiler → packages/loom → packages/loom-client
const LOOM_CLIENT_SRC = path.resolve(__dirname, "../../../loom-client/src");
// packages/loom/src/compiler → packages/loom-client/node_modules
const LOOM_CLIENT_NODE_MODULES = path.resolve(__dirname, "../../../loom-client/node_modules");
// packages/loom/src/compiler → root node_modules (for hoisted deps)
const ROOT_NODE_MODULES = path.resolve(__dirname, "../../../../node_modules");

const CLIENT_ENTRY_POINT = "client/index.tsx";

/**
 * Returns a hash of loom-client source files. Used to bust styles cache when
 * loom-client changes (e.g. GameShell), since game files alone don't change.
 */
export async function getLoomClientSourceHash(): Promise<string> {
  const entries = await fs.readdir(LOOM_CLIENT_SRC, { recursive: true });
  const hashes: string[] = [];
  for (const entry of entries) {
    if (typeof entry !== "string" || (!entry.endsWith(".tsx") && !entry.endsWith(".ts"))) continue;
    const fullPath = path.join(LOOM_CLIENT_SRC, entry);
    const stat = await fs.stat(fullPath);
    if (!stat.isFile()) continue;
    const content = await fs.readFile(fullPath, "utf-8");
    hashes.push(crypto.createHash("sha256").update(content).digest("hex"));
  }
  return crypto.createHash("sha256").update(hashes.sort().join(",")).digest("hex").slice(0, 16);
}

/**
 * Compiles a react-mode game's client code into a self-contained JS bundle.
 *
 * All dependencies (React, loom-client, framer-motion, zustand) are bundled
 * directly into the output so the bundle can run in an isolated iframe context
 * with no shared globals.
 */
export class ClientBundleCompiler {
  private tempDir: string | null = null;

  /**
   * Compile client code from a game's file map into a JS bundle string.
   *
   * @param files - Game source files (same format as ExampleGameFiles.files)
   * @returns Compiled JavaScript bundle, or null if no client code
   */
  async compile(files: Record<string, string>): Promise<string | null> {
    if (!files[CLIENT_ENTRY_POINT]) {
      return null;
    }

    const tempDir = await this.getTempDir();
    const buildId = crypto.randomBytes(8).toString("hex");
    const buildDir = path.join(tempDir, buildId);
    await fs.mkdir(buildDir, { recursive: true });

    try {
      for (const [filePath, content] of Object.entries(files)) {
        const fullPath = path.join(buildDir, filePath);
        await fs.mkdir(path.dirname(fullPath), { recursive: true });
        await fs.writeFile(fullPath, content, "utf-8");
      }

      // Auto-generated entrypoint: imports the game component and calls iframeMount
      const entryContent = [
        `import GameComponent from "./client/index";`,
        `import { iframeMount } from "@fifth-door/loom-client";`,
        `iframeMount(GameComponent);`,
      ].join("\n");
      const entryPath = path.join(buildDir, "__entry.tsx");
      await fs.writeFile(entryPath, entryContent, "utf-8");

      const LOOM_SDK_ENTRY = path.resolve(__dirname, "../sdk/index.ts");

      const result = await esbuild.build({
        entryPoints: [entryPath],
        bundle: true,
        format: "cjs",
        write: false,
        jsx: "automatic",
        jsxImportSource: "react",
        logLevel: "warning",
        loader: { ".css": "empty" },
        // Resolve workspace packages and dependencies from multiple locations:
        // - LOOM_NODE_MODULES: @fifth-door/* workspace packages
        // - LOOM_CLIENT_NODE_MODULES: loom-client's direct dependencies
        // - ROOT_NODE_MODULES: hoisted dependencies (react, framer-motion, etc.)
        nodePaths: [LOOM_NODE_MODULES, LOOM_CLIENT_NODE_MODULES, ROOT_NODE_MODULES],
        alias: {
          "@fifth-door/loom": LOOM_SDK_ENTRY,
        },
      });

      if (result.errors.length > 0) {
        const messages = result.errors.map((e) => e.text).join("\n");
        throw new Error(`Client bundle compilation failed:\n${messages}`);
      }

      return result.outputFiles[0].text;
    } finally {
      await fs.rm(buildDir, { recursive: true, force: true }).catch((err) => {
        logger.warn("Failed to clean up client bundle build dir", { buildDir, error: err });
      });
    }
  }

  /**
   * Compile Tailwind CSS for a react-mode game's client code.
   * Scans game files and loom-client source for Tailwind classes, then generates CSS.
   *
   * @param files - Game source files (same format as ExampleGameFiles.files)
   * @returns Compiled CSS string
   */
  async compileStyles(files: Record<string, string>): Promise<string> {
    const changedContent: Array<{ content: string; extension: string }> = [];

    for (const [filePath, content] of Object.entries(files)) {
      if (filePath.endsWith(".tsx") || filePath.endsWith(".ts")) {
        changedContent.push({
          content,
          extension: filePath.endsWith(".tsx") ? "tsx" : "ts",
        });
      }
    }

    const loomClientEntries = await fs.readdir(LOOM_CLIENT_SRC, { recursive: true });
    for (const entry of loomClientEntries) {
      if (typeof entry !== "string" || (!entry.endsWith(".tsx") && !entry.endsWith(".ts")))
        continue;
      const fullPath = path.join(LOOM_CLIENT_SRC, entry);
      const stat = await fs.stat(fullPath);
      if (!stat.isFile()) continue;
      const content = await fs.readFile(fullPath, "utf-8");
      changedContent.push({
        content,
        extension: entry.endsWith(".tsx") ? "tsx" : "ts",
      });
    }

    const scanner = new Scanner({});
    const candidates = scanner.scanFiles(
      changedContent.map((c) => ({ content: c.content, extension: c.extension })),
    );

    let inputCss = '@import "tailwindcss";';
    const loomClientStyles = await fs
      .readFile(path.join(LOOM_CLIENT_SRC, "styles.css"), "utf-8")
      .catch(() => "");
    if (loomClientStyles) inputCss += `\n${loomClientStyles}`;
    if (files["client/styles.css"]) {
      // Game CSS should only contain :root overrides, @theme inline, and @layer blocks.
      // The agent sometimes generates @import directives (e.g. for loom-client styles)
      // which are always redundant here — we inline all dependencies above.
      const gameStyles = files["client/styles.css"].replace(/@import\s+[^;]+;/g, "");
      inputCss += `\n${gameStyles}`;
    }
    const result = await compile(inputCss, {
      base: __dirname,
      loadStylesheet: async (id, _basePath) => {
        if (id === "tailwindcss") {
          const content = await fs.readFile(TAILWINDCSS_INDEX, "utf-8");
          return { path: TAILWINDCSS_INDEX, base: path.dirname(TAILWINDCSS_INDEX), content };
        }
        throw new Error(`Unknown stylesheet import: ${id}`);
      },
    });
    return result.build(candidates);
  }

  private async getTempDir(): Promise<string> {
    if (!this.tempDir) {
      this.tempDir = path.join(os.tmpdir(), "loom-client-bundles");
      await fs.mkdir(this.tempDir, { recursive: true });
    }
    return this.tempDir;
  }
}
