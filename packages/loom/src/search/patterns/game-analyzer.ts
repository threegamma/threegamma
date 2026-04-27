import * as fs from "node:fs";
import * as path from "node:path";

/**
 * Wraps a game directory and provides convenience methods
 * for detecting patterns, imports, and manifest fields.
 */
export class GameAnalyzer {
  readonly slug: string;
  readonly dir: string;
  readonly files: Map<string, string>;

  private allSource: string;
  private allImports: Set<string>;
  private manifestSource: string | null;

  constructor(gameDir: string) {
    this.dir = gameDir;
    this.slug = path.basename(gameDir);
    this.files = new Map();

    this.readFilesRecursively(gameDir, "");

    this.allSource = [...this.files.values()].join("\n");
    this.allImports = this.extractImports();
    this.manifestSource = this.extractManifestBlock();
  }

  private readFilesRecursively(dir: string, prefix: string) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        this.readFilesRecursively(path.join(dir, entry.name), relPath);
      } else if (
        (entry.name.endsWith(".ts") || entry.name.endsWith(".tsx")) &&
        !entry.name.endsWith(".test.ts") &&
        !entry.name.endsWith(".test.tsx")
      ) {
        const content = fs.readFileSync(path.join(dir, entry.name), "utf-8");
        this.files.set(relPath, content);
      }
    }
  }

  /** Check if any file imports a specific symbol from the SDK */
  imports(symbol: string): boolean {
    return this.allImports.has(symbol);
  }

  /** Check if any file imports any of the given symbols */
  importsAny(...symbols: string[]): boolean {
    return symbols.some((s) => this.allImports.has(s));
  }

  /** Check if any source file contains a regex pattern */
  sourceContains(pattern: RegExp): boolean {
    return pattern.test(this.allSource);
  }

  /** Check if any source file contains a string literal */
  sourceIncludes(text: string): boolean {
    return this.allSource.includes(text);
  }

  /** Check a manifest field value by simple regex on the manifest block */
  manifestHas(pattern: RegExp): boolean {
    if (!this.manifestSource) return false;
    return pattern.test(this.manifestSource);
  }

  /** Check if manifest has a specific string */
  manifestIncludes(text: string): boolean {
    if (!this.manifestSource) return false;
    return this.manifestSource.includes(text);
  }

  /** Get the raw content of a specific file */
  file(name: string): string | undefined {
    return this.files.get(name);
  }

  private extractImports(): Set<string> {
    const symbols = new Set<string>();
    const importRegex = /import\s+(?:type\s+)?{([^}]+)}\s+from\s+["'][^"']+["']/g;

    for (const content of this.files.values()) {
      let match = importRegex.exec(content);
      while (match !== null) {
        const names = match[1].split(",").map((s) =>
          s
            .trim()
            .split(/\s+as\s+/)[0]
            .trim(),
        );
        for (const name of names) {
          if (name) symbols.add(name);
        }
        match = importRegex.exec(content);
      }
    }

    return symbols;
  }

  private extractManifestBlock(): string | null {
    const indexFile = this.files.get("index.ts");
    if (!indexFile) return null;

    const manifestStart = indexFile.indexOf("manifest:");
    if (manifestStart === -1) return null;

    const runtimeStart = indexFile.indexOf("runtime:", manifestStart);
    if (runtimeStart === -1) return indexFile.slice(manifestStart);

    return indexFile.slice(manifestStart, runtimeStart);
  }
}

/** Scan the games directory and return analyzers for each game */
export function loadGames(gamesDir: string): GameAnalyzer[] {
  return scanForGames(gamesDir).sort((a, b) => a.slug.localeCompare(b.slug));
}

// excluded games are not included in the sandbox environment
const EXCLUDED_GAMES = new Set([
  "reddit-says",
  "knowledge-keepers",
  "building-the-nexus",
  "punch-out",
  "make-67",
  "stonk-market",
]);

function scanForGames(dir: string): GameAnalyzer[] {
  const games: GameAnalyzer[] = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (EXCLUDED_GAMES.has(entry.name)) continue;
    const childDir = path.join(dir, entry.name);

    if (fs.existsSync(path.join(childDir, "index.ts"))) {
      games.push(new GameAnalyzer(childDir));
    } else {
      games.push(...scanForGames(childDir));
    }
  }

  return games;
}
