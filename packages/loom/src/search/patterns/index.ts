import * as path from "node:path";
import { detectors } from "./detectors";
import { scanAgentsMdSections } from "./docs-scanner";
import { buildMatrix, formatCsv, formatMarkdown, formatTerminal } from "./format";
import { loadGames } from "./game-analyzer";
import { generateSearchChunks } from "./search-entries";

export { detectors } from "./detectors";
export { scanAgentsMdSections } from "./docs-scanner";
export type { MatrixResult } from "./format";
export { buildMatrix, formatCsv, formatMarkdown, formatTerminal } from "./format";
export { GameAnalyzer, loadGames } from "./game-analyzer";
export type { SearchChunk } from "./search-entries";
export { generateSearchChunks } from "./search-entries";
export type { PatternDetector, SearchEntry } from "./types";

/**
 * Run the full pattern analysis and return the matrix result,
 * synthetic search chunks, and formatted output.
 */
export function analyzePatterns(loomSrcDir: string) {
  const gamesDir = path.join(loomSrcDir, "games");
  const games = loadGames(gamesDir);
  const agentsMdSections = scanAgentsMdSections(loomSrcDir);
  const matrix = buildMatrix(games, detectors, agentsMdSections);
  const searchChunks = generateSearchChunks(detectors, games);

  return {
    matrix,
    searchChunks,
    terminalOutput: formatTerminal(matrix),
    markdownOutput: formatMarkdown(matrix),
    csvOutput: formatCsv(matrix),
  };
}
