/**
 * Thrown when a game's source files are not available yet.
 * This typically happens when the agent is still building the game.
 */
export class GameNotReadyError extends Error {
  constructor(gameSlug: string) {
    super(`Game not ready: ${gameSlug}`);
    this.name = "GameNotReadyError";
  }
}
