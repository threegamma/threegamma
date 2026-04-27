/**
 * Resolve loom-client component class mappings for contrast checking.
 *
 * Parses loom-client component source files to extract game-* class pairings.
 * When the game JSX walker encounters a loom-client component (e.g.,
 * <Button variant="outline">), it uses these mappings to check the component's
 * internal text/bg contrast against the game's token values.
 */

import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { findWorkspaceRoot } from "@fifth-door/utils/node";
import ts from "typescript";
import { type BgClass, parseClasses } from "./ast";

const VAR_GAME_PATTERN = /^var\(--game-([\w-]+)\)$/;

const CSS_COLOR_PROPS: Record<string, "text" | "bg"> = {
  color: "text",
  backgroundColor: "bg",
  background: "bg",
};

export interface ComponentClasses {
  bgClasses: BgClass[];
  textClasses: string[];
  isLargeText: boolean;
  /** All bg classes in the component (superset of bgClasses). Used to mark
   *  the element as having its own background, preventing false inherited-bg
   *  checks. Only set for static components where bg/text are on different elements. */
  allBgClasses?: BgClass[];
}

/** ComponentName -> (variantValue -> classes). Non-variant components use "" as key. */
export type ComponentClassMap = Map<string, Map<string, ComponentClasses>>;

let cached: ComponentClassMap | null = null;

export async function loadComponentClassMap(): Promise<ComponentClassMap> {
  if (cached) return cached;

  const srcDir = await findLoomClientSrc();
  if (!srcDir) {
    cached = new Map();
    return cached;
  }

  const map: ComponentClassMap = new Map();
  const parsedFiles: Array<{ path: string; content: string }> = [];

  for (const filePath of await findTsxFiles(join(srcDir, "components"))) {
    try {
      const content = await readFile(filePath, "utf-8");
      if (!content.includes("game-")) continue;
      parseComponentFile(content, filePath, map);
      parsedFiles.push({ path: filePath, content });
    } catch {}
  }

  propagateInternalUsage(parsedFiles, map);

  cached = map;
  return cached;
}

export function parseComponentSource(content: string, path = "test.tsx"): ComponentClassMap {
  const map: ComponentClassMap = new Map();
  parseComponentFile(content, path, map);
  return map;
}

export function resetComponentClassMapCache(): void {
  cached = null;
}

// ---------------------------------------------------------------------------
// Internal component usage propagation
// ---------------------------------------------------------------------------

/**
 * For exported components that have no game-* classes of their own,
 * check if they render any already-mapped components within the same
 * file and inherit those tokens. Single-file only — does not follow
 * cross-file chains of exported components.
 */
function propagateInternalUsage(
  files: Array<{ path: string; content: string }>,
  map: ComponentClassMap,
): void {
  for (const { path, content } of files) {
    const sf = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const exportedNames = findExportedNames(sf);

    const needsPropagation = exportedNames.filter((name) => !map.has(name));
    if (needsPropagation.length === 0) continue;

    const usedComponents = findRenderedComponents(sf, map);
    if (usedComponents.length === 0) continue;

    let merged: ComponentClasses | null = null;
    for (const compName of usedComponents) {
      const entry = map.get(compName);
      if (!entry) continue;
      const classes = entry.get("");
      if (classes) merged = mergeExtractions(merged, classes);
    }

    if (merged) {
      const variants = new Map<string, ComponentClasses>([["", merged]]);
      for (const name of needsPropagation) {
        map.set(name, variants);
      }
    }
  }
}

function findRenderedComponents(sf: ts.SourceFile, map: ComponentClassMap): string[] {
  const used = new Set<string>();

  function visit(node: ts.Node): void {
    if (ts.isJsxElement(node)) {
      const tagName = node.openingElement.tagName.getText(sf);
      if (map.has(tagName)) used.add(tagName);
    } else if (ts.isJsxSelfClosingElement(node)) {
      const tagName = node.tagName.getText(sf);
      if (map.has(tagName)) used.add(tagName);
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
  return [...used];
}

// ---------------------------------------------------------------------------
// File discovery
// ---------------------------------------------------------------------------

async function findLoomClientSrc(): Promise<string | null> {
  try {
    const pkg = require.resolve("@fifth-door/loom-client/package.json");
    return join(dirname(pkg), "src");
  } catch {}

  try {
    const root = await findWorkspaceRoot();
    return join(root, "packages", "loom-client", "src");
  } catch {}

  return null;
}

async function findTsxFiles(dir: string): Promise<string[]> {
  const result: string[] = [];
  try {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) result.push(...(await findTsxFiles(full)));
      else if (entry.name.endsWith(".tsx")) result.push(full);
    }
  } catch {}
  return result;
}

// ---------------------------------------------------------------------------
// Component parsing
// ---------------------------------------------------------------------------

function parseComponentFile(content: string, path: string, map: ComponentClassMap): void {
  const sf = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const names = findExportedNames(sf);
  if (names.length === 0) return;

  const cvaResult = extractCva(sf);
  if (cvaResult) {
    map.set(names[0], cvaResult);
    return;
  }

  const classes = mergeExtractions(extractStaticClasses(sf), extractInlineStyleTokens(sf));
  if (!classes) return;

  const variants = new Map<string, ComponentClasses>([["", classes]]);
  for (const name of names) {
    if (!map.has(name)) map.set(name, variants);
  }
}

/** Find exported PascalCase function/const names, filtering out SKIP list. */
function findExportedNames(sf: ts.SourceFile): string[] {
  const names: string[] = [];

  for (const stmt of sf.statements) {
    if (
      ts.isFunctionDeclaration(stmt) &&
      stmt.modifiers?.some((m: ts.ModifierLike) => m.kind === ts.SyntaxKind.ExportKeyword) &&
      stmt.name &&
      /^[A-Z]/.test(stmt.name.text)
    ) {
      names.push(stmt.name.text);
    }

    if (ts.isExportDeclaration(stmt) && stmt.exportClause && ts.isNamedExports(stmt.exportClause)) {
      for (const spec of stmt.exportClause.elements) {
        if (/^[A-Z]/.test(spec.name.text)) names.push(spec.name.text);
      }
    }
  }

  return names;
}

/**
 * Extract cva variant-to-class mappings. Returns null if no cva() call found.
 *
 * Walks the AST for `cva(baseClasses, { variants: { variant: { ... } } })`,
 * combines base + variant classes, and maps "" to the defaultVariant.
 */
function extractCva(sf: ts.SourceFile): Map<string, ComponentClasses> | null {
  let result: Map<string, ComponentClasses> | null = null;

  function visit(node: ts.Node): void {
    if (result) return;
    if (
      !ts.isCallExpression(node) ||
      !ts.isIdentifier(node.expression) ||
      node.expression.text !== "cva"
    ) {
      ts.forEachChild(node, visit);
      return;
    }

    const [baseArg, configArg] = node.arguments;
    const baseStr = baseArg && ts.isStringLiteral(baseArg) ? baseArg.text : "";
    if (!configArg || !ts.isObjectLiteralExpression(configArg)) return;

    const variantObj = getPropObj(configArg, "variants", "variant");
    if (!variantObj) return;

    const variants = new Map<string, ComponentClasses>();
    for (const prop of variantObj.properties) {
      if (!ts.isPropertyAssignment(prop) || !ts.isIdentifier(prop.name)) continue;
      if (!ts.isStringLiteral(prop.initializer)) continue;
      variants.set(prop.name.text, parseClasses(`${baseStr} ${prop.initializer.text}`));
    }

    const defaultVariant = getPropStr(configArg, "defaultVariants", "variant");
    if (defaultVariant && variants.has(defaultVariant)) {
      variants.set("", variants.get(defaultVariant)!);
    }

    result = variants;
  }

  visit(sf);
  return result;
}

/**
 * Collect game-* classes from all string literals in the file.
 *
 * Two bg sets are produced:
 * - bgClasses: only bgs that co-exist with text in the same string (for contrast pairing)
 * - allBgClasses: every bg in the component (prevents false inherited-bg checks)
 */
function extractStaticClasses(sf: ts.SourceFile): ComponentClasses | null {
  const pairedBg = new Map<string, BgClass>();
  const allBg = new Map<string, BgClass>();
  const textSet = new Set<string>();
  let isLarge = false;

  function visit(node: ts.Node): void {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      if (!node.text.includes("game-")) return;
      const parsed = parseClasses(node.text);

      for (const bg of parsed.bgClasses) allBg.set(bg.name, bg);

      if (parsed.bgClasses.length > 0 && parsed.textClasses.length > 0) {
        for (const bg of parsed.bgClasses) pairedBg.set(bg.name, bg);
        for (const t of parsed.textClasses) textSet.add(t);
        isLarge = isLarge || parsed.isLargeText;
      } else if (parsed.bgClasses.length === 0 && parsed.textClasses.length > 0) {
        for (const t of parsed.textClasses) textSet.add(t);
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
  if (allBg.size === 0 && textSet.size === 0) return null;
  return {
    bgClasses: [...pairedBg.values()],
    allBgClasses: [...allBg.values()],
    textClasses: [...textSet],
    isLargeText: isLarge,
  };
}

/**
 * Extract game token references from inline `style` prop objects.
 *
 * Catches patterns like:
 *   style={{ color: "var(--game-text)", backgroundColor: "var(--game-background)" }}
 *   style={{ color: textColor ?? "var(--game-text)" }}
 *   style={{ color: value ? "var(--game-text)" : "var(--game-text-muted)" }}
 */
function extractInlineStyleTokens(sf: ts.SourceFile): ComponentClasses | null {
  const pairedBg = new Map<string, BgClass>();
  const allBg = new Map<string, BgClass>();
  const textSet = new Set<string>();

  function extractGameVarTokens(node: ts.Node): string[] {
    if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      const match = node.text.match(VAR_GAME_PATTERN);
      return match ? [match[1]] : [];
    }
    if (ts.isBinaryExpression(node)) {
      if (
        node.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken ||
        node.operatorToken.kind === ts.SyntaxKind.BarBarToken
      ) {
        return extractGameVarTokens(node.right);
      }
    }
    if (ts.isConditionalExpression(node)) {
      return [...extractGameVarTokens(node.whenTrue), ...extractGameVarTokens(node.whenFalse)];
    }
    return [];
  }

  function visitStyleObject(obj: ts.ObjectLiteralExpression): void {
    const localBgs: BgClass[] = [];
    const localTexts: string[] = [];

    for (const prop of obj.properties) {
      if (!ts.isPropertyAssignment(prop)) continue;
      const propName = ts.isIdentifier(prop.name) ? prop.name.text : null;
      if (!propName) continue;

      const type = CSS_COLOR_PROPS[propName];
      if (!type) continue;

      for (const tokenName of extractGameVarTokens(prop.initializer)) {
        if (type === "bg") {
          const bgClass: BgClass = { name: `bg-game-${tokenName}`, opacity: 100 };
          localBgs.push(bgClass);
          allBg.set(bgClass.name, bgClass);
        } else {
          const textClass = `text-game-${tokenName}`;
          localTexts.push(textClass);
          textSet.add(textClass);
        }
      }
    }

    if (localBgs.length > 0 && localTexts.length > 0) {
      for (const bg of localBgs) pairedBg.set(bg.name, bg);
    }
  }

  function visit(node: ts.Node): void {
    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && node.name.text === "style") {
      const init = node.initializer;
      if (
        init &&
        ts.isJsxExpression(init) &&
        init.expression &&
        ts.isObjectLiteralExpression(init.expression)
      ) {
        visitStyleObject(init.expression);
      }
    }
    ts.forEachChild(node, visit);
  }

  visit(sf);
  if (allBg.size === 0 && textSet.size === 0) return null;

  return {
    bgClasses: [...pairedBg.values()],
    allBgClasses: [...allBg.values()],
    textClasses: [...textSet],
    isLargeText: false,
  };
}

function mergeExtractions(
  a: ComponentClasses | null,
  b: ComponentClasses | null,
): ComponentClasses | null {
  if (!a && !b) return null;
  if (!a) return b;
  if (!b) return a;

  const bgMap = new Map<string, BgClass>();
  for (const bg of a.bgClasses) bgMap.set(bg.name, bg);
  for (const bg of b.bgClasses) bgMap.set(bg.name, bg);

  const allBgMap = new Map<string, BgClass>();
  for (const bg of a.allBgClasses ?? a.bgClasses) allBgMap.set(bg.name, bg);
  for (const bg of b.allBgClasses ?? b.bgClasses) allBgMap.set(bg.name, bg);

  const textSet = new Set([...a.textClasses, ...b.textClasses]);

  return {
    bgClasses: [...bgMap.values()],
    allBgClasses: [...allBgMap.values()],
    textClasses: [...textSet],
    isLargeText: a.isLargeText || b.isLargeText,
  };
}

// ---------------------------------------------------------------------------
// AST helpers
// ---------------------------------------------------------------------------

/** Traverse nested object properties: obj.key1.key2 → ObjectLiteralExpression | null */
function getPropObj(
  obj: ts.ObjectLiteralExpression,
  ...keys: string[]
): ts.ObjectLiteralExpression | null {
  let current: ts.ObjectLiteralExpression = obj;
  for (const key of keys) {
    const prop = current.properties.find(
      (p): p is ts.PropertyAssignment =>
        ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && p.name.text === key,
    );
    if (!prop || !ts.isObjectLiteralExpression(prop.initializer)) return null;
    current = prop.initializer;
  }
  return current;
}

/** Traverse nested object properties to a string value: obj.key1.key2 → string | null */
function getPropStr(obj: ts.ObjectLiteralExpression, ...keys: string[]): string | null {
  const lastKey = keys.pop()!;
  const parent = keys.length > 0 ? getPropObj(obj, ...keys) : obj;
  if (!parent) return null;
  const prop = parent.properties.find(
    (p): p is ts.PropertyAssignment =>
      ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && p.name.text === lastKey,
  );
  if (!prop || !ts.isStringLiteral(prop.initializer)) return null;
  return prop.initializer.text;
}
