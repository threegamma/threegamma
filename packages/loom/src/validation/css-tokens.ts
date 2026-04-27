/**
 * Validates CSS token usage patterns in game stylesheets.
 *
 * Enforces that hex values go in :root, not directly in @theme inline.
 * Direct hex in @theme bypasses :root variables, breaking inherited CSS
 * like body text color.
 */

const HEX_PATTERN = /#([0-9a-fA-F]{3,8})\b/;

export interface CssTokenViolation {
  file: string;
  line: number;
  token: string;
  value: string;
}

/**
 * Check game CSS files for hex values directly in @theme inline blocks.
 *
 * This pattern breaks inherited CSS because it bypasses :root variables.
 * Games should use :root { --game-*: #hex; } for overrides.
 */
export function checkCssTokens(gameFiles: Record<string, string>): CssTokenViolation[] {
  const violations: CssTokenViolation[] = [];

  for (const [path, content] of Object.entries(gameFiles)) {
    if (!path.endsWith(".css")) continue;

    // Find @theme inline blocks
    const themeMatch = content.match(/@theme\s+inline\s*\{([^}]+)\}/s);
    if (!themeMatch) continue;

    const themeBlock = themeMatch[1];
    const themeBlockStart = content.indexOf(themeMatch[0]);

    // Find --color-game-* declarations with hex values
    const colorVarPattern = /(--color-game-[\w-]+)\s*:\s*([^;]+);/g;
    let match: RegExpExecArray | null;

    match = colorVarPattern.exec(themeBlock);
    while (match !== null) {
      const [fullMatch, token, value] = match;
      const trimmedValue = value.trim();

      // Check if it's a direct hex value (not a var() reference)
      if (HEX_PATTERN.test(trimmedValue) && !trimmedValue.startsWith("var(")) {
        // Calculate line number
        const matchIndex = themeBlockStart + themeMatch[0].indexOf(fullMatch);
        const lineNumber = content.slice(0, matchIndex).split("\n").length;

        violations.push({
          file: path,
          line: lineNumber,
          token,
          value: trimmedValue,
        });
      }
      match = colorVarPattern.exec(themeBlock);
    }
  }

  return violations;
}

/** Format violations into a readable error message */
export function formatCssTokenViolations(violations: CssTokenViolation[]): string {
  if (violations.length === 0) return "";

  const lines: string[] = [
    `${violations.length} CSS token error(s) — hex values in @theme inline bypass :root and break inherited styles:`,
  ];

  for (const v of violations) {
    lines.push(`  ${v.file}:${v.line} — ${v.token}: ${v.value}`);
  }

  lines.push("");
  lines.push("  Move to :root instead:");
  lines.push("    :root {");
  for (const v of violations) {
    const rootToken = v.token.replace("--color-game-", "--game-");
    lines.push(`      ${rootToken}: ${v.value};`);
  }
  lines.push("    }");

  return lines.join("\n");
}
