/**
 * Service for voting/polling mechanics.
 *
 * VotingService enables games where players vote on shared content and see
 * aggregated results. Unlike ContentService (which stores game data) or
 * PlayerContentService (which stores per-player data), VotingService:
 *
 * - Enforces one vote per player per key
 * - Provides efficient tallying without fetching all votes
 * - Scopes votes to the game by default, with optional per-match filtering
 *
 * Use cases:
 * - Polling games (vote on who's the bigger AH)
 * - Community surveys across all players of a game
 * - Per-match polls (use `matchOnly: true` in tally)
 *
 * The `key` parameter identifies what's being voted on (e.g., a content key,
 * poll ID, or date). The `optionId` is the choice the player made.
 */
export interface VotingService {
  /**
   * Cast or update a vote.
   * If the player has already voted for this key, their vote is updated.
   *
   * @param key - Identifier for the voting context (e.g., content key)
   * @param optionId - The option being voted for
   */
  vote(key: string, optionId: string): Promise<void>;

  /**
   * Get the current player's vote for a key.
   *
   * @param key - Identifier for the voting context
   * @returns The optionId they voted for, or null if they haven't voted
   */
  getVote(key: string): Promise<string | null>;

  /**
   * Get aggregated vote counts for a key.
   *
   * @param key - Identifier for the voting context
   * @param options - Optional filtering. `matchOnly: true` restricts to votes from the current match.
   * @returns Map of optionId to vote count
   */
  tally(key: string, options?: { matchOnly?: boolean }): Promise<Record<string, number>>;
}
