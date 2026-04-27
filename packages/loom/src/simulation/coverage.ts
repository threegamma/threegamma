import { readFileSync } from "node:fs";
import inspector from "node:inspector";
import { findSourceMap } from "node:module";

export interface UncoveredBlock {
  /** Start line in original TypeScript source (1-indexed) */
  startLine: number;
  /** End line in original TypeScript source (1-indexed) */
  endLine: number;
  /** First line of the block for context */
  preview: string;
  /**
   * True when the block is structurally unreachable via valid simulation input.
   * Noise blocks are still counted in branch totals but suppressed in the report.
   *
   * Three categories:
   *   1. `throw new` — server-side guard against cheating/malformed actions
   *   2. ` ?? `      — nullish coalescing fallback; left-hand side is always non-null in practice
   *   3. `return []` / `return {}` etc. — short-circuit empty-return guard (e.g. multi-player guards in single-player games)
   */
  isNoise: boolean;
}

export interface FunctionCov {
  name: string;
  callCount: number;
  uncoveredBlocks: number;
  /** Uncovered blocks classified as noise (defensive guards, ?? fallbacks, etc.) */
  noiseBlocks: number;
  totalBlocks: number;
  /** Source locations of uncovered blocks, mapped back to TypeScript */
  uncoveredLocations: UncoveredBlock[];
}

export interface FileCov {
  /** Relative path from src/games/, e.g. "tictactoe/phases.ts" */
  path: string;
  functions: FunctionCov[];
}

export interface GameCoverage {
  files: FileCov[];
}

type InspectorPost = (method: string, params?: object) => Promise<unknown>;

interface V8Range {
  startOffset: number;
  endOffset: number;
  count: number;
}

interface V8Function {
  functionName: string;
  ranges: V8Range[];
  isBlockCoverage: boolean;
}

interface V8Script {
  scriptId: string;
  url: string;
  functions: V8Function[];
}

/**
 * Collects V8 precise coverage via the inspector Session API.
 * Start before simulation, collect after — filters to src/games/ files only.
 * Translates uncovered block byte offsets back to TypeScript line numbers via source maps.
 */
export class CoverageCollector {
  private session: inspector.Session;
  private post: InspectorPost;
  private scriptIds = new Map<string, string>(); // url -> scriptId

  constructor() {
    this.session = new inspector.Session();
    this.post = (method, params) =>
      new Promise((res, rej) => {
        const cb = (err: Error | null, data: unknown) => (err ? rej(err) : res(data));
        if (params !== undefined) {
          this.session.post(method, params, cb);
        } else {
          this.session.post(method, cb);
        }
      });
  }

  async start(): Promise<void> {
    this.session.connect();

    // Capture scriptId for each game file as it is parsed
    this.session.on(
      "Debugger.scriptParsed",
      (msg: inspector.InspectorNotification<inspector.Debugger.ScriptParsedEventDataType>) => {
        const { url, scriptId } = msg.params;
        if (url.includes("/src/games/")) {
          this.scriptIds.set(url, scriptId);
        }
      },
    );

    await this.post("Debugger.enable");
    await this.post("Profiler.enable");
    await this.post("Profiler.startPreciseCoverage", { callCount: true, detailed: true });
  }

  async collect(): Promise<GameCoverage> {
    const data = await this.post("Profiler.takePreciseCoverage");
    const scripts: V8Script[] = (data as { result: V8Script[] }).result ?? [];
    const gameScripts = scripts.filter((s) => s.url.includes("/src/games/"));

    const files: FileCov[] = await Promise.all(
      gameScripts.map((script) => this.processScript(script)),
    );

    this.session.disconnect();

    return { files: files.filter((f) => f.functions.length > 0) };
  }

  private async processScript(script: V8Script): Promise<FileCov> {
    const gamesIdx = script.url.indexOf("/src/games/");
    const filePath = gamesIdx >= 0 ? script.url.slice(gamesIdx + "/src/games/".length) : script.url;

    // Get compiled source and source map for offset translation
    const scriptSource = await this.getScriptSource(script.url);
    const sourceMap = scriptSource ? findSourceMap(script.url) : null;
    const tsLines = sourceMap ? this.readTsSourceLines(script.url) : null;

    const functions: FunctionCov[] = script.functions
      .filter((fn) => fn.functionName !== "")
      .map((fn): FunctionCov => {
        const callCount: number = fn.ranges[0]?.count ?? 0;

        let uncoveredBlocks = 0;
        let totalBlocks = 0;
        const uncoveredLocations: UncoveredBlock[] = [];

        if (fn.isBlockCoverage && fn.ranges.length > 1) {
          const subRanges = fn.ranges.slice(1);
          totalBlocks = subRanges.length;

          for (const range of subRanges) {
            if (range.count === 0) {
              uncoveredBlocks++;
              if (scriptSource && sourceMap && tsLines) {
                const loc = this.resolveLocation(scriptSource, sourceMap, tsLines, range);
                if (loc) uncoveredLocations.push(loc);
              }
            }
          }
        }

        const noiseBlocks = uncoveredLocations.filter((loc) => loc.isNoise).length;

        return {
          name: fn.functionName,
          callCount,
          uncoveredBlocks,
          noiseBlocks,
          totalBlocks,
          uncoveredLocations,
        };
      });

    return { path: filePath, functions };
  }

  private async getScriptSource(url: string): Promise<string | null> {
    const scriptId = this.scriptIds.get(url);
    if (!scriptId) return null;
    try {
      const result = await this.post("Debugger.getScriptSource", { scriptId });
      return (result as { scriptSource: string }).scriptSource ?? null;
    } catch {
      return null;
    }
  }

  private readTsSourceLines(url: string): string[] | null {
    try {
      const filePath = url.replace("file://", "");
      return readFileSync(filePath, "utf8").split("\n");
    } catch {
      return null;
    }
  }

  /**
   * Translate a V8 byte-offset range in compiled JS to a TypeScript line range
   * using the source map registered by tsx.
   */
  private resolveLocation(
    compiledSource: string,
    sourceMap: ReturnType<typeof findSourceMap>,
    tsLines: string[],
    range: V8Range,
  ): UncoveredBlock | null {
    if (!sourceMap) return null;

    const startEntry = this.offsetToEntry(compiledSource, sourceMap, range.startOffset);
    const endEntry = this.offsetToEntry(compiledSource, sourceMap, range.endOffset - 1);

    if (!startEntry || !("originalLine" in startEntry)) return null;

    interface Mapped {
      originalLine: number;
    }
    const start = startEntry as Mapped;
    const startLine = start.originalLine; // 0-indexed
    const endLine =
      endEntry && "originalLine" in endEntry ? (endEntry as Mapped).originalLine : startLine;
    const preview = (tsLines[startLine] ?? "").trim();
    const blockLines = tsLines.slice(startLine, endLine + 1).map((l) => l.trim());

    return {
      startLine: startLine + 1,
      endLine: endLine + 1,
      preview,
      isNoise: isNoiseBlock(preview, blockLines),
    };
  }

  private offsetToEntry(
    source: string,
    sourceMap: ReturnType<typeof findSourceMap>,
    offset: number,
  ) {
    const before = source.slice(0, offset);
    const line = (before.match(/\n/g) ?? []).length;
    const col = offset - before.lastIndexOf("\n") - 1;
    return sourceMap?.findEntry(line, col) ?? null;
  }
}

/**
 * Classify an uncovered block as noise based on its source content.
 *
 * Noise = structurally unreachable via valid simulation input, not a real coverage gap:
 *
 *   1. throw new (anywhere in block) — server-side guard against cheating or malformed
 *                   actions. The view/harness ensures only valid actions are sent.
 *
 *   2.  ??        — right-hand side of a nullish coalescing expression; the left-hand
 *                   side is always non-null in a valid game state.
 *
 *   3. return []; / return {}; / return null; / return { state }; etc. — short-circuit
 *                   guard returns (empty value, identity state) used as turn guards
 *                   or wrong-player guards in games where the condition never fires.
 *
 *   4. Block body consisting entirely of throws/empty returns — e.g. an `if (playerId
 *                   !== state.currentPlayer)` guard whose body is only a throw or
 *                   identity return.
 */
function isNoiseBlock(preview: string, blockLines: string[]): boolean {
  // Any throw anywhere in the block (server-side guard)
  if (blockLines.some((l) => l.startsWith("throw "))) return true;
  // Nullish coalescing fallback on the first line
  if (preview.includes(" ?? ")) return true;
  // Explicit guard returns on the first line
  if (/return\s+(\[\]|\{\}|null|undefined|""|'');?$/.test(preview)) return true;
  if (/^return\s*\{\s*state\s*\};?$/.test(preview)) return true;
  // Block whose body lines are all empty guard returns (e.g. if-guard returning [])
  const bodyLines = blockLines.slice(1).filter((l) => l.length > 0 && l !== "{" && l !== "}");
  if (
    bodyLines.length > 0 &&
    bodyLines.every(
      (l) =>
        /return\s+(\[\]|\{\}|null|undefined|""|'');?$/.test(l) ||
        /^return\s*\{\s*state\s*\};?$/.test(l),
    )
  ) {
    return true;
  }
  return false;
}
