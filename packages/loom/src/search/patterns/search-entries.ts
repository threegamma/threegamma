import type { GameAnalyzer } from "./game-analyzer";
import type { PatternDetector } from "./types";

/**
 * Search chunk format compatible with the Loom search index.
 * These synthetic chunks supplement the existing SDK + game chunks
 * with pattern-level entries that match how the agent searches.
 */
export interface SearchChunk {
  id: string;
  content: string;
  file: string;
  type: "sdk";
  metadata: {
    name: string;
    kind: "section";
    signature: string;
    description: string;
    lineStart: number;
    lineEnd: number;
  };
}

/**
 * Generate synthetic search chunks from the pattern registry.
 * These are purpose-built to match the agent's natural language queries
 * and bridge to the actual SDK code and game examples.
 */
export function generateSearchChunks(
  detectors: PatternDetector[],
  games: GameAnalyzer[],
): SearchChunk[] {
  const chunks: SearchChunk[] = [];

  for (const detector of detectors) {
    if (!detector.searchEntry) continue;

    const { description, apis, agentsMdSection } = detector.searchEntry;

    // Find which games demonstrate this pattern
    const matchingGames = games.filter((g) => detector.detect(g)).map((g) => g.slug);

    // Build the chunk content
    const lines: string[] = [];
    lines.push(`# ${detector.label}`);
    lines.push("");
    lines.push(description);

    if (apis.length > 0) {
      lines.push("");
      lines.push(`**APIs:** ${apis.join(", ")}`);
    }

    if (matchingGames.length > 0) {
      lines.push("");
      lines.push(`**Example games:** ${matchingGames.join(", ")}`);
    }

    if (agentsMdSection) {
      lines.push("");
      lines.push(
        `**Docs:** Read the "${agentsMdSection}" section in AGENTS.md for full setup code and examples.`,
      );
    }

    chunks.push({
      id: `pattern:${detector.id}`,
      content: lines.join("\n"),
      file: `patterns/${detector.category}/${detector.id}`,
      type: "sdk",
      metadata: {
        name: detector.label,
        kind: "section",
        signature: `Pattern: ${detector.label}`,
        description,
        lineStart: 0,
        lineEnd: 0,
      },
    });
  }

  return chunks;
}
