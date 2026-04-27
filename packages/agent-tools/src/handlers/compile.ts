import { logger } from "@fifth-door/logger";
import { ClientBundleCompiler } from "@fifth-door/loom/compiler";
import {
  checkContrast,
  checkCssTokens,
  formatCssTokenViolations,
  formatViolations,
} from "@fifth-door/loom/validation";
import { shellQuote } from "@fifth-door/utils/node";
import { GAME_DIR, readGameFiles } from "../sandbox";
import type { CompileInput, LintInput } from "../schemas/compile";
import type { ToolContext, ToolResult } from "../types";
import { FatalToolError, StaleDependenciesError } from "../types";

const clientBundleCompiler = new ClientBundleCompiler();

/** Parse TypeScript compilation errors from output */
export function parseTypeScriptErrors(output: string): Array<{
  file: string;
  line: number;
  column: number;
  code: string;
  message: string;
}> {
  const errorRegex = /^(.+?)\((\d+),(\d+)\): error (\w+): (.+)$/gm;
  const errors: Array<{
    file: string;
    line: number;
    column: number;
    code: string;
    message: string;
  }> = [];

  let match: RegExpExecArray | null = null;
  match = errorRegex.exec(output);
  while (match !== null) {
    errors.push({
      file: match[1],
      line: Number.parseInt(match[2], 10),
      column: Number.parseInt(match[3], 10),
      code: match[4],
      message: match[5],
    });
    match = errorRegex.exec(output);
  }

  return errors;
}

/** Parse ESLint stylish formatter output */
function parseEslintErrors(output: string): Array<{
  file: string;
  line: number;
  column: number;
  rule: string;
  message: string;
}> {
  const errors: Array<{
    file: string;
    line: number;
    column: number;
    rule: string;
    message: string;
  }> = [];

  const lines = output.split("\n");
  let currentFile = "";

  for (const line of lines) {
    // File header: absolute path on its own line (no leading whitespace)
    if (line.startsWith("/") && !line.includes("  ")) {
      currentFile = line.trim();
      continue;
    }

    // Error line: "  10:5  error  Some message  rule-name"
    const errorMatch = line.match(/^\s+(\d+):(\d+)\s+error\s+(.+?)\s{2,}(\S+)\s*$/);
    if (errorMatch && currentFile) {
      errors.push({
        file: currentFile,
        line: Number.parseInt(errorMatch[1], 10),
        column: Number.parseInt(errorMatch[2], 10),
        message: errorMatch[3],
        rule: errorMatch[4],
      });
    }
  }

  return errors;
}

/** Type-check the game with tsc --noEmit, and validate client bundle if present */
export async function compile(_input: CompileInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    // Run tsc (sandbox) and client bundle (local esbuild) in parallel
    const [tscResult, bundleError] = await Promise.all([
      ctx.sandbox.executeCommand(`cd ${shellQuote(GAME_DIR)} && ./node_modules/.bin/tsc --noEmit`),
      readGameFiles(ctx.sandbox).then(async (gameFiles) => {
        try {
          await clientBundleCompiler.compile(gameFiles);
          return null;
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          logger.warn("Client bundle compilation failed", { error: message });
          return `Client bundle failed to compile: ${message}`;
        }
      }),
    ]);

    if (tscResult.exitCode !== 0 && ctx.assertDependencies) {
      await ctx.assertDependencies("typecheck");
    }

    const tscOutput = tscResult.stdout + tscResult.stderr;
    const tscErrors = tscResult.exitCode !== 0 ? parseTypeScriptErrors(tscOutput) : [];
    const messages: string[] = [];

    let tscErrorsByFile: Map<string, typeof tscErrors> | undefined;
    if (tscErrors.length > 0) {
      tscErrorsByFile = new Map();
      for (const error of tscErrors) {
        if (!tscErrorsByFile.has(error.file)) tscErrorsByFile.set(error.file, []);
        tscErrorsByFile.get(error.file)!.push(error);
      }
      const summary = Array.from(tscErrorsByFile.entries())
        .map(([file, fileErrors]) => `${file}: ${fileErrors.length} error(s)`)
        .join(", ");
      messages.push(`TypeScript compilation failed with ${tscErrors.length} error(s). ${summary}`);
    } else if (tscResult.exitCode !== 0) {
      messages.push("TypeScript compilation failed");
    }

    if (bundleError) {
      messages.push(bundleError);
    }

    if (messages.length > 0) {
      return {
        success: false,
        message: messages.join("\n\n"),
        data: tscErrorsByFile
          ? {
              errors: tscErrors.slice(0, 20),
              errorsByFile: Array.from(tscErrorsByFile.entries()).map(([file, fileErrors]) => ({
                file,
                count: fileErrors.length,
                errors: fileErrors.slice(0, 5),
              })),
            }
          : undefined,
      };
    }

    return {
      success: true,
      message: "TypeScript compilation succeeded — no errors",
    };
  } catch (error) {
    if (error instanceof FatalToolError) throw error;
    if (error instanceof StaleDependenciesError) throw error;
    return {
      success: false,
      message: `Compilation error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/** Lint the game with ESLint + APCA contrast checking */
export async function lint(_input: LintInput, ctx: ToolContext): Promise<ToolResult> {
  try {
    const result = await ctx.sandbox.executeCommand(
      `cd ${shellQuote(GAME_DIR)} && ./node_modules/.bin/eslint server/ client/ *.ts`,
    );

    if (result.exitCode !== 0 && ctx.assertDependencies) {
      await ctx.assertDependencies("lint");
    }

    const output = result.stdout + result.stderr;

    // Run APCA contrast check and CSS token validation
    const gameFiles = await readGameFiles(ctx.sandbox);
    const contrastViolations = await checkContrast(gameFiles);
    const cssTokenViolations = checkCssTokens(gameFiles);

    const contrastWarning =
      contrastViolations.length > 0 ? formatViolations(contrastViolations) : null;
    const cssTokenWarning =
      cssTokenViolations.length > 0 ? formatCssTokenViolations(cssTokenViolations) : null;

    const hasValidationErrors = contrastViolations.length > 0 || cssTokenViolations.length > 0;
    const validationMessages = [cssTokenWarning, contrastWarning].filter(Boolean).join("\n\n");

    if (result.exitCode === 0) {
      if (hasValidationErrors) {
        return {
          success: false,
          message: `ESLint passed but:\n\n${validationMessages}`,
          data: { contrastViolations, cssTokenViolations },
        };
      }
      return {
        success: true,
        message: "Lint passed — no errors or warnings",
      };
    }

    const errors = parseEslintErrors(output);

    if (errors.length > 0) {
      const errorsByFile = new Map<string, typeof errors>();
      for (const error of errors) {
        if (!errorsByFile.has(error.file)) {
          errorsByFile.set(error.file, []);
        }
        errorsByFile.get(error.file)!.push(error);
      }

      const summary = Array.from(errorsByFile.entries())
        .map(([file, fileErrors]) => `${file}: ${fileErrors.length} error(s)`)
        .join(", ");

      let message = `ESLint found ${errors.length} error(s). ${summary}`;
      if (validationMessages) {
        message += `\n\n${validationMessages}`;
      }

      return {
        success: false,
        message,
        data: {
          errors: errors.slice(0, 20),
          errorsByFile: Array.from(errorsByFile.entries()).map(([file, fileErrors]) => ({
            file,
            count: fileErrors.length,
            errors: fileErrors.slice(0, 5),
          })),
          contrastViolations,
          cssTokenViolations,
        },
      };
    }

    return {
      success: false,
      message: "ESLint failed",
      data: { stdout: result.stdout, stderr: result.stderr, exitCode: result.exitCode },
    };
  } catch (error) {
    if (error instanceof FatalToolError) throw error;
    if (error instanceof StaleDependenciesError) throw error;
    return {
      success: false,
      message: `Lint error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}
