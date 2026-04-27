/**
 * Color contrast checker for game files using APCA algorithm.
 */

import ts from "typescript";
import { APCA_LC_LARGE, APCA_LC_NORMAL, calcAPCA } from "./apca";
import {
  collectFunctionReturnStrings,
  collectHeaderContentTextClasses,
  collectJsxElements,
  type ElementInfo,
  findInheritedBackgrounds,
} from "./ast";
import { loadComponentClassMap } from "./components";
import { buildTokenMap, classToToken, resolveToken } from "./tokens";

export interface ContrastViolation {
  file: string;
  textLine: number;
  bgLine: number;
  bgClass: string;
  textClass: string;
  bgHex: string;
  textHex: string;
  apcaLc: number;
  apcaRequired: number;
}

/** Check all game TSX files for color contrast violations */
export async function checkContrast(
  gameFiles: Record<string, string>,
): Promise<ContrastViolation[]> {
  const tokenMap = await buildTokenMap(gameFiles);
  const componentClassMap = await loadComponentClassMap();
  const violations: ContrastViolation[] = [];

  for (const [path, content] of Object.entries(gameFiles)) {
    if (!path.endsWith(".tsx") && !path.endsWith(".ts")) continue;

    const sourceFile = ts.createSourceFile(
      path,
      content,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const functionReturns = collectFunctionReturnStrings(sourceFile);
    const { elements, componentCalls } = collectJsxElements(
      sourceFile,
      functionReturns,
      componentClassMap,
    );

    for (const element of elements) {
      checkSameElementPairings(element, tokenMap, path, violations);
      checkInheritedBackgrounds(element, tokenMap, path, violations, componentCalls);
    }
  }

  checkHeaderBackground(gameFiles, tokenMap, violations);

  return deduplicateViolations(violations);
}

function checkHeaderBackground(
  gameFiles: Record<string, string>,
  tokenMap: Record<string, string>,
  violations: ContrastViolation[],
): void {
  const headerBgHex = tokenMap["--game-header"] ?? tokenMap["--game-primary"];
  if (!headerBgHex) return;

  // Find the CSS file and line where the header color is defined
  let cssFile = "client/styles.css";
  let headerLine = 1;
  for (const [path, content] of Object.entries(gameFiles)) {
    if (!path.endsWith(".css")) continue;
    const lines = content.split("\n");
    const idx = lines.findIndex(
      (l) => l.includes("--game-header") && !l.includes("var(--game-header"),
    );
    if (idx >= 0) {
      cssFile = path;
      headerLine = idx + 1;
      break;
    }
    if (cssFile === "client/styles.css") {
      const primaryIdx = lines.findIndex(
        (l) => l.includes("--game-primary") && !l.includes("var(--game-primary"),
      );
      if (primaryIdx >= 0) {
        cssFile = path;
        headerLine = primaryIdx + 1;
      }
    }
  }

  // Check hardcoded white text in GameShell Header against header background
  const whiteHex = "#ffffff";
  const whiteApcaLc = Math.abs(calcAPCA(whiteHex, headerBgHex));
  if (whiteApcaLc < APCA_LC_NORMAL) {
    violations.push({
      file: cssFile,
      textLine: headerLine,
      bgLine: headerLine,
      bgClass: "--game-header",
      textClass: "text-white (Header)",
      bgHex: headerBgHex,
      textHex: whiteHex,
      apcaLc: Math.round(whiteApcaLc * 10) / 10,
      apcaRequired: APCA_LC_NORMAL,
    });
  }

  // Check text classes from headerContent prop on <GameShell>
  for (const [path, content] of Object.entries(gameFiles)) {
    if (!path.endsWith(".tsx") && !path.endsWith(".ts")) continue;

    const sourceFile = ts.createSourceFile(
      path,
      content,
      ts.ScriptTarget.Latest,
      true,
      ts.ScriptKind.TSX,
    );
    const functionReturns = collectFunctionReturnStrings(sourceFile);
    const headerInfos = collectHeaderContentTextClasses(sourceFile, functionReturns);

    for (const info of headerInfos) {
      for (const textClass of info.textClasses) {
        const textToken = classToToken(textClass);
        if (!textToken) continue;
        const textHex = resolveToken(textToken, tokenMap);
        if (!textHex) continue;

        const apcaRequired = info.isLargeText ? APCA_LC_LARGE : APCA_LC_NORMAL;
        const apcaLc = Math.abs(calcAPCA(textHex, headerBgHex));
        if (apcaLc < apcaRequired) {
          violations.push({
            file: path,
            textLine: info.line,
            bgLine: info.line,
            bgClass: "--game-header (GameShell)",
            textClass,
            bgHex: headerBgHex,
            textHex,
            apcaLc: Math.round(apcaLc * 10) / 10,
            apcaRequired,
          });
        }
      }
    }
  }
}

function checkSameElementPairings(
  element: ElementInfo,
  tokenMap: Record<string, string>,
  path: string,
  violations: ContrastViolation[],
): void {
  for (const branch of element.branches) {
    for (const bg of branch.bgClasses) {
      if (bg.opacity < 25) continue;

      const bgToken = classToToken(bg.name);
      if (!bgToken) continue;
      const bgHex = resolveToken(bgToken, tokenMap);
      if (!bgHex) continue;

      for (const textClass of branch.textClasses) {
        const textToken = classToToken(textClass);
        if (!textToken) continue;
        const textHex = resolveToken(textToken, tokenMap);
        if (!textHex) continue;

        const apcaLc = Math.abs(calcAPCA(textHex, bgHex));
        const apcaRequired = branch.isLargeText ? APCA_LC_LARGE : APCA_LC_NORMAL;

        if (apcaLc < apcaRequired) {
          violations.push({
            file: path,
            textLine: element.line,
            bgLine: element.line,
            bgClass: bg.name,
            textClass,
            bgHex,
            textHex,
            apcaLc: Math.round(apcaLc * 10) / 10,
            apcaRequired,
          });
        }
      }
    }
  }
}

function checkInheritedBackgrounds(
  element: ElementInfo,
  tokenMap: Record<string, string>,
  path: string,
  violations: ContrastViolation[],
  componentCalls: Map<string, Array<{ bg: string; bgLine: number }>>,
): void {
  // Only check text classes from branches that lack their own bg.
  // A ternary like `cond ? "bg-game-primary" : "text-game-text"` has bg in one
  // branch and text in another — the text-only branch needs inherited bg checking.
  let textClassesToCheck: string[];
  if (element.branches.length > 0) {
    textClassesToCheck = [
      ...new Set(
        element.branches.filter((b) => b.bgClasses.length === 0).flatMap((b) => b.textClasses),
      ),
    ];
  } else if (element.bgClasses.length > 0) {
    return;
  } else {
    textClassesToCheck = element.textClasses;
  }

  if (textClassesToCheck.length === 0) return;

  const inheritedBgs = findInheritedBackgrounds(element);
  const resolvedInheritedBgs = inheritedBgs
    .map(({ bg, sourceLine }) => {
      const token = classToToken(bg.name);
      if (!token) return null;
      const hex = resolveToken(token, tokenMap);
      if (!hex) return null;
      return { bg, sourceLine, hex };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  for (const textClass of textClassesToCheck) {
    const textToken = classToToken(textClass);
    if (!textToken) continue;
    const textHex = resolveToken(textToken, tokenMap);
    if (!textHex) continue;

    const apcaRequired = element.isLargeText ? APCA_LC_LARGE : APCA_LC_NORMAL;

    // When an ancestor has multiple bg classes (e.g. a component with overlay +
    // content panel), the text renders against one of them. Only flag if text
    // fails contrast against ALL inherited backgrounds.
    let worstViolation: ContrastViolation | null = null;
    let allFail = true;

    for (const { bg: inheritedBg, sourceLine: bgLine, hex: bgHex } of resolvedInheritedBgs) {
      const apcaLc = Math.abs(calcAPCA(textHex, bgHex));
      if (apcaLc >= apcaRequired) {
        allFail = false;
        break;
      }
      if (!worstViolation || apcaLc < worstViolation.apcaLc) {
        worstViolation = {
          file: path,
          textLine: element.line,
          bgLine,
          bgClass: inheritedBg.name,
          textClass,
          bgHex,
          textHex,
          apcaLc: Math.round(apcaLc * 10) / 10,
          apcaRequired,
        };
      }
    }

    if (allFail && worstViolation) {
      violations.push(worstViolation);
    }
  }

  // Cross-component inheritance — only if no inherited bg found within component
  if (
    inheritedBgs.length === 0 &&
    element.containingFunction &&
    componentCalls.has(element.containingFunction)
  ) {
    const callsWithBg = componentCalls.get(element.containingFunction)!;
    const resolvedCallBgs = callsWithBg
      .map(({ bg, bgLine }) => {
        const token = classToToken(bg);
        if (!token) return null;
        const hex = resolveToken(token, tokenMap);
        if (!hex) return null;
        return { bg, bgLine, hex };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    for (const textClass of textClassesToCheck) {
      const textToken = classToToken(textClass);
      if (!textToken) continue;
      const textHex = resolveToken(textToken, tokenMap);
      if (!textHex) continue;

      const apcaRequired = element.isLargeText ? APCA_LC_LARGE : APCA_LC_NORMAL;
      let worstViolation: ContrastViolation | null = null;
      let allFail = true;

      for (const { bg: bgClass, bgLine, hex: bgHex } of resolvedCallBgs) {
        const apcaLc = Math.abs(calcAPCA(textHex, bgHex));
        if (apcaLc >= apcaRequired) {
          allFail = false;
          break;
        }
        if (!worstViolation || apcaLc < worstViolation.apcaLc) {
          worstViolation = {
            file: path,
            textLine: element.line,
            bgLine,
            bgClass,
            textClass,
            bgHex,
            textHex,
            apcaLc: Math.round(apcaLc * 10) / 10,
            apcaRequired,
          };
        }
      }

      if (allFail && worstViolation) {
        violations.push(worstViolation);
      }
    }
  }
}

function deduplicateViolations(violations: ContrastViolation[]): ContrastViolation[] {
  const groups = new Map<string, ContrastViolation[]>();

  for (const v of violations) {
    const key = `${v.file}:${v.textLine}:${v.bgClass}:${v.textClass}`;

    if (!groups.has(key)) {
      groups.set(key, []);
    }
    groups.get(key)!.push(v);
  }

  const result: ContrastViolation[] = [];
  for (const group of groups.values()) {
    // Prefer violations where text and bg are on the same line (direct pairing)
    const direct = group.find((v) => v.textLine === v.bgLine);
    if (direct) {
      result.push(direct);
    } else {
      // Pick nearest bg source line for deterministic output
      group.sort((a, b) => Math.abs(a.bgLine - a.textLine) - Math.abs(b.bgLine - b.textLine));
      result.push(group[0]);
    }
  }

  return result;
}

/** Format violations into a readable error message for the agent */
export function formatViolations(violations: ContrastViolation[]): string {
  const lines: string[] = [];

  if (violations.length > 0) {
    lines.push(
      `${violations.length} contrast error(s) — text is hard to read on these backgrounds:`,
    );
    for (const v of violations) {
      if (v.textLine === v.bgLine) {
        lines.push(
          `  ${v.file}:${v.textLine} — ${v.textClass} ${v.textHex} on ${v.bgClass} ${v.bgHex}`,
        );
      } else {
        lines.push(
          `  ${v.file} — ${v.textClass} ${v.textHex} [line ${v.textLine}] on ${v.bgClass} ${v.bgHex} [line ${v.bgLine}]`,
        );
      }
    }
    lines.push("");
    lines.push(
      "Fix: Change one of the classes, add a new token, or override the token value in styles.css.",
    );
  }

  return lines.join("\n");
}
