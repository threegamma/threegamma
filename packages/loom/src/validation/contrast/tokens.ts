/**
 * CSS token parsing and resolution for game color variables.
 */

import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { findWorkspaceRoot } from "@fifth-door/utils/node";

const HEX_PATTERN = /#([0-9a-fA-F]{3,8})\b/;

/**
 * Fallback token defaults for when loom-client isn't available (e.g., in sandbox).
 * These should match the :root values in loom-client/src/styles.css.
 */
const FALLBACK_TOKEN_DEFAULTS: Record<string, string> = {
  "--game-text": "#171717",
  "--game-text-muted": "#737373",
  "--game-text-on-primary": "#fafafa",
  "--game-contrast": "#fafafa",
  "--game-primary": "#074030",
  "--game-secondary": "#d4cab9",
  "--game-accent": "#78959c",
  "--game-success": "#16a34a",
  "--game-success-active": "#15803d",
  "--game-error": "#dc2626",
  "--game-error-active": "#b91c1c",
  "--game-warning": "#f59e0b",
  "--game-warning-active": "#d97706",
  "--game-interactive": "#f59e0b",
  "--game-interactive-active": "#d97706",
  "--game-background": "#ffffff",
  "--game-disabled": "#a3a3a3",
  "--game-highlight": "#fde68a",
  "--game-border": "#d4d4d4",
};

/** Cached base tokens loaded from loom-client */
let cachedBaseTokens: Record<string, string> | null = null;

/**
 * Load base token defaults from loom-client/src/styles.css.
 *
 * Tries two resolution strategies:
 * 1. npm package resolution (monorepo with node_modules)
 * 2. Workspace root resolution (finds monorepo root, then navigates to loom-client)
 *
 * Falls back to FALLBACK_TOKEN_DEFAULTS if neither works, but this indicates
 * a setup problem - we want the live values to catch drift.
 */
async function loadBaseTokens(): Promise<Record<string, string>> {
  if (cachedBaseTokens) return cachedBaseTokens;

  const errors: Array<{ path: string; error: string }> = [];

  // Strategy 1: npm package resolution (monorepo)
  try {
    const loomClientPkg = require.resolve("@fifth-door/loom-client/package.json");
    const stylesPath = join(dirname(loomClientPkg), "src", "styles.css");
    const css = await readFile(stylesPath, "utf-8");
    cachedBaseTokens = parseTokensFromCSS(css);
    return cachedBaseTokens;
  } catch (e) {
    errors.push({
      path: "@fifth-door/loom-client (npm)",
      error: e instanceof Error ? e.message : String(e),
    });
  }

  // Strategy 2: Workspace root resolution
  try {
    const workspaceRoot = await findWorkspaceRoot();
    const stylesPath = join(workspaceRoot, "packages", "loom-client", "src", "styles.css");
    const css = await readFile(stylesPath, "utf-8");
    cachedBaseTokens = parseTokensFromCSS(css);
    return cachedBaseTokens;
  } catch (e) {
    errors.push({
      path: "workspace root",
      error: e instanceof Error ? e.message : String(e),
    });
  }

  // Last resort fallback - log warning so we notice if this happens
  console.warn(
    "[contrast-check] Could not load loom-client/src/styles.css, using fallback defaults.",
  );
  for (const { path, error } of errors) {
    console.warn(`  - ${path}: ${error}`);
  }
  cachedBaseTokens = FALLBACK_TOKEN_DEFAULTS;
  return cachedBaseTokens;
}

/**
 * Extract --game-* token hex values from CSS file contents.
 *
 * Parses two sources:
 * 1. :root { --game-*: #hex; } — canonical pattern for token overrides
 * 2. @theme inline { --color-game-*: #hex; } — Tailwind 4 pattern (games sometimes
 *    put hex values directly here instead of using var(--game-*) indirection)
 *
 * Both patterns are valid CSS and work at runtime. The checker handles both
 * so contrast validation matches actual rendered colors.
 */
function parseTokensFromCSS(css: string): Record<string, string> {
  const tokens: Record<string, string> = {};

  // Parse all :root { --game-*: #hex; } blocks (last value wins, matching CSS cascade)
  for (const rootMatch of css.matchAll(/:root\s*\{([^}]+)\}/gs)) {
    const rootBlock = rootMatch[1];
    const varPattern = /(--game-[\w-]+)\s*:\s*([^;]+);/g;
    for (const match of rootBlock.matchAll(varPattern)) {
      const [, name, value] = match;
      const hexMatch = value.trim().match(HEX_PATTERN);
      if (hexMatch) {
        tokens[name] = hexMatch[0];
      }
    }
  }

  // Parse all @theme inline { --color-game-*: #hex; } blocks
  // Games sometimes put hex values directly in @theme instead of using
  // the :root { --game-*: #hex } + @theme { --color-game-*: var(--game-*) } pattern.
  for (const themeMatch of css.matchAll(/@theme\s+inline\s*\{([^}]+)\}/gs)) {
    const themeBlock = themeMatch[1];
    const colorVarPattern = /(--color-game-[\w-]+)\s*:\s*([^;]+);/g;
    for (const match of themeBlock.matchAll(colorVarPattern)) {
      const [, name, value] = match;
      const hexMatch = value.trim().match(HEX_PATTERN);
      if (hexMatch) {
        const tokenName = name.replace("--color-game-", "--game-");
        tokens[tokenName] = hexMatch[0];
      }
    }
  }

  return tokens;
}
/** Build resolved token map from game files, starting with loom-client defaults */
export async function buildTokenMap(
  gameFiles: Record<string, string>,
): Promise<Record<string, string>> {
  const merged = { ...(await loadBaseTokens()) };

  for (const [path, content] of Object.entries(gameFiles)) {
    if (path.endsWith(".css")) {
      const tokens = parseTokensFromCSS(content);
      Object.assign(merged, tokens);
    }
  }

  return merged;
}

/** Resolve a CSS variable name to its hex value */
export function resolveToken(token: string, tokenMap: Record<string, string>): string | null {
  return tokenMap[token] ?? null;
}

/** Derive CSS token name from Tailwind class (e.g., bg-game-node-foundation -> --game-node-foundation) */
export function classToToken(className: string): string | null {
  const bgMatch = className.match(/^bg-game-(.+)$/);
  if (bgMatch) return `--game-${bgMatch[1]}`;

  const textMatch = className.match(/^text-game-(.+)$/);
  if (textMatch) return `--game-${textMatch[1]}`;

  return null;
}
