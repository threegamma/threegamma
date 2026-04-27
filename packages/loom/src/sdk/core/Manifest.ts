import type { AssetManifest, ContentManifest, LLMManifest } from "./services";

/**
 * Structured description of a game for display in the UI.
 */
export interface GameDescription {
  /** One-sentence overview of what the game is */
  overview: string;
  /** One-sentence description of the win condition */
  goal: string;
  /** 1-3 short bullet points describing core gameplay */
  gameplay: string[];
  /** One-sentence description of how the game ends */
  end: string;
}

/** How scores are tracked for leaderboards */
export type LeaderboardMode = "competitive" | "high_score" | "low_score" | "win_loss" | "none";

/** Whether this is a standard or daily game */
export type PlayStyle = "standard" | "daily";

/**
 * Static metadata and external dependencies for a game.
 * Declarative information that can be extracted without running code.
 */
export interface GameManifest {
  /** Display name of the game */
  name: string;
  /** Minimum number of players required */
  minPlayers: number;
  /** Maximum number of players supported */
  maxPlayers: number;
  /** Structured description for UI display */
  description: GameDescription;

  /**
   * How scores are tracked for leaderboards.
   * - competitive: Multiplayer games with winners/losers
   * - high_score: Solo games where higher is better
   * - low_score: Solo games where lower is better (golf scoring, fewest moves)
   * - win_loss: Track wins/losses without scores
   * - none: No leaderboard
   */
  leaderboardMode?: LeaderboardMode;

  /**
   * Whether this is a standard or daily game.
   * - standard: Play anytime, unlimited games
   * - daily: One puzzle per day, same for all players
   */
  playStyle?: PlayStyle;

  /** LLM calls for AI-powered mechanics */
  llm?: LLMManifest;
  /** Content types for game data (questions, puzzles, etc.) */
  content?: ContentManifest;
  /** Player content types for per-player data */
  playerContent?: ContentManifest;
  /** Asset declarations */
  assets?: AssetManifest;

  /**
   * Whether to show the platform victory screen on game completion.
   * Defaults to true. Set to false for games that display results
   * inline (polls, surveys) where a separate victory overlay is unwanted.
   */
  showVictoryScreen?: boolean;
}
