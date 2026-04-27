/**
 * Excluded games - these are:
 * - Excluded from search index (agent can't find them)
 * - Excluded from sandbox files (agent can't see them as examples)
 * - Shown in "Test Games" section on /studio/games (not "Reference Games")
 *
 * All other games are reference games and shown to the agent.
 */
const EXCLUDED_GAME_SLUGS = new Set([
  "instant-win",
  "reddit-says",
  "knowledge-keepers",
  "building-the-nexus",
  "punch-out",
  "make-67",
  "stonk-market",
]);

/**
 * Get the list of excluded game slugs.
 * These are excluded from search index and sandbox files.
 */
export function getExcludedGameSlugs(): string[] {
  return Array.from(EXCLUDED_GAME_SLUGS);
}
