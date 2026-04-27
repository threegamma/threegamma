/**
 * JSX AST traversal for extracting class names and element relationships.
 */

import ts from "typescript";

export type BgClass = { name: string; opacity: number };

export interface ClassBranch {
  bgClasses: BgClass[];
  textClasses: string[];
  isLargeText: boolean;
}

export interface ElementInfo {
  node: ts.JsxElement | ts.JsxSelfClosingElement;
  line: number;
  bgClasses: BgClass[];
  textClasses: string[];
  isLargeText: boolean;
  branches: ClassBranch[];
  parent: ElementInfo | null;
  containingFunction: string | null;
}

const LARGE_TEXT_SIZE_CLASSES = new Set([
  "text-xl",
  "text-2xl",
  "text-3xl",
  "text-4xl",
  "text-5xl",
  "text-6xl",
  "text-7xl",
  "text-8xl",
  "text-9xl",
]);
const BOLD_CLASSES = new Set(["font-bold", "font-extrabold", "font-black", "font-semibold"]);
const LARGE_BOLD_SIZE_CLASSES = new Set(["text-lg", ...LARGE_TEXT_SIZE_CLASSES]);

/** Collect all function declarations and their possible return string values */
export function collectFunctionReturnStrings(sourceFile: ts.SourceFile): Map<string, string[]> {
  const functionReturns = new Map<string, string[]>();

  function extractStringsFromNode(node: ts.Node): string[] {
    const strings: string[] = [];

    function visit(n: ts.Node): void {
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) {
        strings.push(n.text);
      } else if (ts.isReturnStatement(n) && n.expression) {
        visit(n.expression);
      } else if (ts.isConditionalExpression(n)) {
        visit(n.whenTrue);
        visit(n.whenFalse);
      } else if (ts.isSwitchStatement(n)) {
        for (const clause of n.caseBlock.clauses) {
          for (const stmt of clause.statements) {
            visit(stmt);
          }
        }
      } else if (ts.isBlock(n)) {
        for (const stmt of n.statements) {
          visit(stmt);
        }
      } else {
        ts.forEachChild(n, visit);
      }
    }

    visit(node);
    return strings;
  }

  function visitNode(node: ts.Node): void {
    if (ts.isVariableStatement(node)) {
      for (const decl of node.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.initializer) {
          const name = decl.name.text;
          if (ts.isArrowFunction(decl.initializer) || ts.isFunctionExpression(decl.initializer)) {
            const strings = extractStringsFromNode(decl.initializer.body);
            if (strings.length > 0) {
              functionReturns.set(name, strings);
            }
          }
        }
      }
    }

    if (ts.isFunctionDeclaration(node) && node.name && node.body) {
      const name = node.name.text;
      const strings = extractStringsFromNode(node.body);
      if (strings.length > 0) {
        functionReturns.set(name, strings);
      }
    }

    ts.forEachChild(node, visitNode);
  }

  visitNode(sourceFile);
  return functionReturns;
}

/**
 * Extract class groups from a className attribute value.
 * Classes within a group can co-exist, but different groups are mutually exclusive.
 */
export function extractClassGroups(
  node: ts.Node,
  functionReturns: Map<string, string[]>,
): string[][] {
  function extractFromExpr(expr: ts.Node): string[][] {
    if (ts.isStringLiteral(expr) || ts.isNoSubstitutionTemplateLiteral(expr)) {
      return [[expr.text]];
    }

    if (ts.isTemplateExpression(expr)) {
      let staticText = expr.head.text;
      for (const span of expr.templateSpans) {
        staticText += ` ${span.literal.text}`;
      }

      let groups: string[][] = staticText.trim() ? [[staticText]] : [[]];

      for (const span of expr.templateSpans) {
        const spanGroups = extractFromExpr(span.expression);
        if (spanGroups.length > 0) {
          const newGroups: string[][] = [];
          for (const existing of groups) {
            for (const spanGroup of spanGroups) {
              newGroups.push([...existing, ...spanGroup]);
            }
          }
          groups = newGroups;
        }
      }
      return groups;
    }

    if (ts.isConditionalExpression(expr)) {
      const whenTrue = extractFromExpr(expr.whenTrue);
      const whenFalse = extractFromExpr(expr.whenFalse);
      return [...whenTrue, ...whenFalse];
    }

    if (ts.isCallExpression(expr)) {
      const groups: string[][] = [];

      if (ts.isIdentifier(expr.expression)) {
        const funcName = expr.expression.text;
        const returnStrings = functionReturns.get(funcName);
        if (returnStrings) {
          for (const str of returnStrings) {
            groups.push([str]);
          }
        }
      }

      for (const arg of expr.arguments) {
        const argGroups = extractFromExpr(arg);
        groups.push(...argGroups);
      }

      return groups.length > 0 ? groups : [[]];
    }

    if (ts.isBinaryExpression(expr)) {
      const left = extractFromExpr(expr.left);
      const right = extractFromExpr(expr.right);
      const combined: string[][] = [];
      for (const l of left) {
        for (const r of right) {
          combined.push([...l, ...r]);
        }
      }
      return combined.length > 0 ? combined : [[]];
    }

    if (ts.isParenthesizedExpression(expr)) {
      return extractFromExpr(expr.expression);
    }

    return [[]];
  }

  return extractFromExpr(node).filter((g) => g.length > 0);
}

/** Parse classes string and extract bg/text game classes */
export function parseClasses(classStr: string): {
  bgClasses: BgClass[];
  textClasses: string[];
  isLargeText: boolean;
} {
  const tokens = classStr.split(/\s+/).filter(Boolean);
  const bgClasses: BgClass[] = [];
  const textClasses: string[] = [];
  let hasLargeSize = false;
  let hasBoldLargeSize = false;
  let isBold = false;

  for (const token of tokens) {
    const withoutVariant = token.replace(/^([\w-]+:)+/, "");
    const opacityMatch = withoutVariant.match(/\/(\d+)$/);
    const opacity = opacityMatch ? parseInt(opacityMatch[1], 10) : 100;
    const clean = withoutVariant.replace(/\/\d+$/, "");

    if (clean.startsWith("bg-game-")) {
      bgClasses.push({ name: clean, opacity });
    }
    if (clean.startsWith("text-game-")) {
      textClasses.push(clean);
    }
    if (LARGE_TEXT_SIZE_CLASSES.has(clean)) hasLargeSize = true;
    if (LARGE_BOLD_SIZE_CLASSES.has(clean)) hasBoldLargeSize = true;
    if (BOLD_CLASSES.has(clean)) isBold = true;
  }

  const isLargeText = hasLargeSize || (isBold && hasBoldLargeSize);
  return { bgClasses, textClasses, isLargeText };
}

function getContainingFunctionName(node: ts.Node): string | null {
  let current = node.parent;
  while (current) {
    if (ts.isFunctionDeclaration(current) && current.name) {
      return current.name.text;
    }
    if (ts.isFunctionExpression(current) && current.name) {
      return current.name.text;
    }
    if (ts.isArrowFunction(current)) {
      const parent = current.parent;
      if (ts.isVariableDeclaration(parent) && ts.isIdentifier(parent.name)) {
        return parent.name.text;
      }
    }
    current = current.parent;
  }
  return null;
}

function getVariantProp(attributes: ts.JsxAttributes, sourceFile: ts.SourceFile): string {
  for (const attr of attributes.properties) {
    if (!ts.isJsxAttribute(attr)) continue;
    if (attr.name.getText(sourceFile) !== "variant") continue;
    const init = attr.initializer;
    if (init && ts.isStringLiteral(init)) return init.text;
    if (
      init &&
      ts.isJsxExpression(init) &&
      init.expression &&
      ts.isStringLiteral(init.expression)
    ) {
      return init.expression.text;
    }
  }
  return "";
}

function mergeComponentClasses(
  info: {
    bgClasses: BgClass[];
    textClasses: string[];
    isLargeText: boolean;
    branches: ClassBranch[];
  },
  resolved: {
    bgClasses: BgClass[];
    textClasses: string[];
    isLargeText: boolean;
    allBgClasses?: BgClass[];
  },
): void {
  // allBgClasses (if set) marks the element as owning a background, preventing
  // false inherited-bg checks. bgClasses (paired subset) is used for branches.
  info.bgClasses.push(...(resolved.allBgClasses ?? resolved.bgClasses));
  info.isLargeText = info.isLargeText || resolved.isLargeText;

  // When a component has backgrounds (allBgClasses) but none are in the same
  // string literal as text (bgClasses empty), the bg and text live on different
  // JSX elements within the component. Don't propagate the component's text to
  // game-level branches — the component owns its own bg/text pairing and
  // game-level inherited backgrounds are irrelevant to it.
  if (
    resolved.allBgClasses &&
    resolved.allBgClasses.length > 0 &&
    resolved.bgClasses.length === 0
  ) {
    return;
  }

  info.textClasses.push(...resolved.textClasses);

  if (info.branches.length === 0) {
    info.branches.push({
      bgClasses: [...resolved.bgClasses],
      textClasses: [...resolved.textClasses],
      isLargeText: resolved.isLargeText,
    });
  } else {
    for (const branch of info.branches) {
      branch.bgClasses.push(...resolved.bgClasses);
      branch.textClasses.push(...resolved.textClasses);
      branch.isLargeText = branch.isLargeText || resolved.isLargeText;
    }
  }
}

/** Walk JSX tree and collect element info with parent relationships */
export function collectJsxElements(
  sourceFile: ts.SourceFile,
  functionReturns: Map<string, string[]>,
  componentClassMap?: Map<
    string,
    Map<string, { bgClasses: BgClass[]; textClasses: string[]; isLargeText: boolean }>
  >,
): {
  elements: ElementInfo[];
  componentCalls: Map<string, Array<{ bg: string; bgLine: number }>>;
} {
  const elements: ElementInfo[] = [];
  const nodeToInfo = new Map<ts.Node, ElementInfo>();
  const componentCalls = new Map<string, Array<{ bg: string; bgLine: number }>>();

  function getClassName(attributes: ts.JsxAttributes): {
    bgClasses: BgClass[];
    textClasses: string[];
    isLargeText: boolean;
    branches: ClassBranch[];
  } {
    const result = {
      bgClasses: [] as BgClass[],
      textClasses: [] as string[],
      isLargeText: false,
      branches: [] as ClassBranch[],
    };

    for (const attr of attributes.properties) {
      if (!ts.isJsxAttribute(attr)) continue;
      if (attr.name.getText(sourceFile) !== "className") continue;

      const init = attr.initializer;
      if (!init) continue;

      let classGroups: string[][] = [];
      if (ts.isStringLiteral(init)) {
        classGroups = [[init.text]];
      } else if (ts.isJsxExpression(init) && init.expression) {
        classGroups = extractClassGroups(init.expression, functionReturns);
      }

      for (const group of classGroups) {
        const branch: ClassBranch = { bgClasses: [], textClasses: [], isLargeText: false };
        for (const classStr of group) {
          const parsed = parseClasses(classStr);
          branch.bgClasses.push(...parsed.bgClasses);
          branch.textClasses.push(...parsed.textClasses);
          branch.isLargeText = branch.isLargeText || parsed.isLargeText;
        }
        if (branch.bgClasses.length > 0 || branch.textClasses.length > 0) {
          result.branches.push(branch);
        }
        result.bgClasses.push(...branch.bgClasses);
        result.textClasses.push(...branch.textClasses);
        result.isLargeText = result.isLargeText || branch.isLargeText;
      }
    }

    return result;
  }

  function findParentElement(node: ts.Node): ElementInfo | null {
    let current = node.parent;
    while (current) {
      const info = nodeToInfo.get(current);
      if (info) return info;
      current = current.parent;
    }
    return null;
  }

  function visit(node: ts.Node): void {
    if (ts.isJsxElement(node)) {
      const opening = node.openingElement;
      const classes = getClassName(opening.attributes);
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      const tagName = opening.tagName.getText(sourceFile);

      const info: ElementInfo = {
        node,
        line,
        ...classes,
        parent: null,
        containingFunction: getContainingFunctionName(node),
      };

      if (/^[A-Z]/.test(tagName) && componentClassMap?.has(tagName)) {
        const entry = componentClassMap.get(tagName)!;
        const variant = getVariantProp(opening.attributes, sourceFile);
        const resolved = entry.get(variant) || entry.get("");
        if (resolved) mergeComponentClasses(info, resolved);
      }

      elements.push(info);
      nodeToInfo.set(node, info);
    } else if (ts.isJsxSelfClosingElement(node)) {
      const classes = getClassName(node.attributes);
      const line = sourceFile.getLineAndCharacterOfPosition(node.getStart()).line + 1;
      const tagName = node.tagName.getText(sourceFile);

      if (/^[A-Z]/.test(tagName)) {
        const parentInfo = findParentElement(node);
        let bgFromAncestor: string | null = null;
        let bgSourceLine: number | null = null;
        let current: ElementInfo | null = parentInfo;
        while (current && !bgFromAncestor) {
          for (const bg of current.bgClasses) {
            if (bg.opacity >= 25) {
              bgFromAncestor = bg.name;
              bgSourceLine = current.line;
              break;
            }
          }
          current = current.parent;
        }

        if (bgFromAncestor && bgSourceLine !== null) {
          if (!componentCalls.has(tagName)) {
            componentCalls.set(tagName, []);
          }
          componentCalls.get(tagName)!.push({ bg: bgFromAncestor, bgLine: bgSourceLine });
        }
      }

      const info: ElementInfo = {
        node,
        line,
        ...classes,
        parent: null,
        containingFunction: getContainingFunctionName(node),
      };

      if (/^[A-Z]/.test(tagName) && componentClassMap?.has(tagName)) {
        const entry = componentClassMap.get(tagName)!;
        const variant = getVariantProp(node.attributes, sourceFile);
        const resolved = entry.get(variant) || entry.get("");
        if (resolved) mergeComponentClasses(info, resolved);
      }

      elements.push(info);
      nodeToInfo.set(node, info);
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);

  for (const info of elements) {
    info.parent = findParentElement(info.node);
  }

  return { elements, componentCalls };
}

export interface HeaderContentInfo {
  line: number;
  textClasses: string[];
  isLargeText: boolean;
}

/** Find <GameShell headerContent={JSX}> and extract text classes from the prop JSX. */
export function collectHeaderContentTextClasses(
  sourceFile: ts.SourceFile,
  functionReturns: Map<string, string[]>,
): HeaderContentInfo[] {
  const results: HeaderContentInfo[] = [];

  function visit(node: ts.Node): void {
    let attrs: ts.JsxAttributes | undefined;
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(sourceFile) === "GameShell") {
      attrs = node.openingElement.attributes;
    } else if (
      ts.isJsxSelfClosingElement(node) &&
      node.tagName.getText(sourceFile) === "GameShell"
    ) {
      attrs = node.attributes;
    }

    if (attrs) {
      for (const attr of attrs.properties) {
        if (!ts.isJsxAttribute(attr)) continue;
        if (attr.name.getText(sourceFile) !== "headerContent") continue;
        const init = attr.initializer;
        if (!init || !ts.isJsxExpression(init) || !init.expression) continue;

        const { textClasses, isLargeText } = collectTextClassesFromJsx(
          init.expression,
          sourceFile,
          functionReturns,
        );
        if (textClasses.length > 0) {
          const line = sourceFile.getLineAndCharacterOfPosition(attr.getStart()).line + 1;
          results.push({ line, textClasses, isLargeText });
        }
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return results;
}

/** Walk a JSX subtree and collect all text-game-* classes from className attributes. */
function collectTextClassesFromJsx(
  node: ts.Node,
  sourceFile: ts.SourceFile,
  functionReturns: Map<string, string[]>,
): { textClasses: string[]; isLargeText: boolean } {
  const textSet = new Set<string>();
  let isLargeText = false;

  function visit(n: ts.Node): void {
    let attrs: ts.JsxAttributes | undefined;
    if (ts.isJsxElement(n)) attrs = n.openingElement.attributes;
    else if (ts.isJsxSelfClosingElement(n)) attrs = n.attributes;

    if (attrs) {
      for (const attr of attrs.properties) {
        if (!ts.isJsxAttribute(attr)) continue;
        if (attr.name.getText(sourceFile) !== "className") continue;
        const init = attr.initializer;
        if (!init) continue;

        let groups: string[][] = [];
        if (ts.isStringLiteral(init)) groups = [[init.text]];
        else if (ts.isJsxExpression(init) && init.expression) {
          groups = extractClassGroups(init.expression, functionReturns);
        }

        for (const group of groups) {
          for (const str of group) {
            const parsed = parseClasses(str);
            for (const tc of parsed.textClasses) textSet.add(tc);
            isLargeText = isLargeText || parsed.isLargeText;
          }
        }
      }
    }

    ts.forEachChild(n, visit);
  }

  visit(node);
  return { textClasses: [...textSet], isLargeText };
}

export interface InheritedBackground {
  bg: BgClass;
  sourceLine: number;
}

/** Find the nearest ancestor with a bg-game-* class, including source line */
export function findInheritedBackgrounds(
  element: ElementInfo,
  minOpacity: number = 25,
): InheritedBackground[] {
  const backgrounds: InheritedBackground[] = [];
  let current = element.parent;
  while (current) {
    for (const bg of current.bgClasses) {
      if (bg.opacity >= minOpacity) {
        backgrounds.push({ bg, sourceLine: current.line });
      }
    }
    if (backgrounds.length > 0) {
      return backgrounds;
    }
    current = current.parent;
  }
  return backgrounds;
}
