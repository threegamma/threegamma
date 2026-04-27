import type { GameAnalyzer } from "./game-analyzer";

export interface SearchEntry {
  /** Natural language description for embedding (matches how agent would search) */
  description: string;
  /** SDK symbols/APIs this pattern involves */
  apis: string[];
  /** Expected AGENTS.md section heading (## level) that documents this pattern */
  agentsMdSection?: string;
}

export interface PatternDetector {
  id: string;
  category: "components" | "interactions" | "input" | "services" | "structure";
  label: string;
  detect: (game: GameAnalyzer) => boolean;
  /** Search index metadata for synthetic retrieval chunks */
  searchEntry?: SearchEntry;
}
