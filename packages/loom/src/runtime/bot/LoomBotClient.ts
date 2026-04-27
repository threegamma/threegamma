/**
 * Bot client for programmatic game interaction.
 *
 * Wraps LoomRoom with an interface designed for AI agents and testing:
 * - Observe game state from any player's perspective
 * - Execute actions and inputs
 * - Track history and rewind to previous states
 */

import type {
  GameState,
  Player,
  PlayerResult,
  SerializedGameState,
} from "../../sdk/core/GameState";
import type { AvailableAction, GameAction } from "../../sdk/core/Phase";
import type { LoomRoom } from "../Room";
import type { BotObservation, HistoryIndex, HistorySnapshot } from "./types";

/**
 * Client for programmatic game interaction.
 *
 * @example Basic usage
 * ```typescript
 * const room = new LoomRoom(game, services);
 * const client = new LoomBotClient(room);
 *
 * // Start game
 * await client.create([{ id: 1, username: "Bot1" }, { id: 2, username: "Bot2" }]);
 *
 * // Game loop
 * let obs = await client.observe(1);
 * while (!obs.complete) {
 *   // Choose action based on obs.state.layout
 *   obs = await client.action(1, { name: "play_card", data: "card_5" });
 * }
 * ```
 *
 * @example Testing scenarios
 * ```typescript
 * // Set up specific state
 * client.setState(customState);
 * client.setPhaseStack(["selectSuit"]);
 *
 * // Test from that point
 * const obs = await client.observe(1);
 * ```
 *
 * @example History and rewind
 * ```typescript
 * // Get turn history
 * const history = client.getHistory();
 * // history.turns: [{ turn: 1, playerId: 1, type: "action", action: { name: "play_card", data: "card_5" } }, ...]
 *
 * // Inspect state at a specific turn
 * const pastState = client.getStateAtTurn(3);
 *
 * // Rewind to try different path
 * client.rewindToTurn(3);
 * const obs = await client.action(1, { name: "draw", data: "deck" });  // Different choice
 * ```
 */
export class LoomBotClient<TState extends GameState, TAction extends GameAction = GameAction> {
  private room: LoomRoom<TState, TAction>;
  private history: HistorySnapshot<TState>[] = [];
  private turnCounter = 0;
  private isComplete = false;
  private results?: PlayerResult[];

  constructor(room: LoomRoom<TState, TAction>) {
    this.room = room;
  }

  /**
   * Initialize game with players.
   * @returns Initial observation for the first player
   */
  async create(players: Player[]): Promise<BotObservation> {
    await this.room.onCreate(players);
    this.history = [];
    this.turnCounter = 0;
    this.isComplete = false;
    this.results = undefined;
    return this.observe(players[0].id);
  }

  /**
   * Get current game observation for a player.
   */
  async observe(playerId: number): Promise<BotObservation> {
    const state = await this.room.getClientState(playerId);
    const phase = this.room.getCurrentPhaseId();

    return {
      state,
      phase,
      complete: this.isComplete,
      results: this.results,
    };
  }

  /**
   * Send a named event as a player.
   * @returns New observation after the event
   */
  async action(playerId: number, action: TAction): Promise<BotObservation> {
    const stateBefore = structuredClone(this.room.getState());
    const phaseBefore = this.room.getCurrentPhaseId();

    const result = await this.room.onAction(playerId, action);

    this.turnCounter++;
    this.history.push({
      summary: {
        turn: this.turnCounter,
        playerId,
        type: "action",
        action,
      },
      stateBefore,
      phaseBefore,
    });

    if (result.complete) {
      this.isComplete = true;
      this.results = result.results;
    }

    return this.observe(playerId);
  }

  /**
   * Get available actions for a player in the current phase.
   */
  async getActions(playerId: number): Promise<AvailableAction[]> {
    return this.room.getPlayerActions(playerId);
  }

  /**
   * Get the full unfiltered game state.
   * Useful for debugging and assertions.
   */
  getFullState(): TState {
    return this.room.getState();
  }

  /**
   * Set game state directly.
   * Useful for setting up test scenarios.
   */
  setState(state: TState): void {
    this.room.setState(state);
  }

  /**
   * Set the phase stack directly.
   * Useful for testing specific phase configurations.
   */
  setPhaseStack(phaseIds: string[]): void {
    this.room.setPhaseStack(phaseIds);
  }

  /**
   * Get lightweight history index.
   * Shows what happened without full state snapshots.
   */
  getHistory(): HistoryIndex {
    return {
      turns: this.history.map((h) => h.summary),
      currentTurn: this.turnCounter,
    };
  }

  /**
   * Get full state at a specific turn (before that turn's action was taken).
   * @param turn - Turn number (1-indexed)
   * @throws Error if turn doesn't exist
   */
  getStateAtTurn(turn: number): TState {
    const snapshot = this.history.find((h) => h.summary.turn === turn);
    if (!snapshot) {
      throw new Error(`Turn ${turn} not found in history`);
    }
    return structuredClone(snapshot.stateBefore);
  }

  /**
   * Rewind game to the state before a specific turn.
   * Erases history after that point.
   * @param turn - Turn number to rewind to (state will be as it was before that turn)
   * @returns Observation at the rewound state
   */
  rewindToTurn(turn: number): BotObservation {
    const snapshotIndex = this.history.findIndex((h) => h.summary.turn === turn);
    if (snapshotIndex === -1) {
      throw new Error(`Turn ${turn} not found in history`);
    }

    const snapshot = this.history[snapshotIndex];

    // Restore state and phase
    this.room.setState(structuredClone(snapshot.stateBefore));
    this.room.setPhaseStack([snapshot.phaseBefore]);

    // Truncate history (remove this turn and everything after)
    this.history = this.history.slice(0, snapshotIndex);
    this.turnCounter = turn - 1;

    // Reset completion status
    this.isComplete = false;
    this.results = undefined;

    // Get first player from state for observation
    const state = this.room.getState();

    return {
      state: { ...state } as unknown as SerializedGameState,
      phase: snapshot.phaseBefore,
      complete: false,
    };
  }

  /**
   * Check if the game is complete.
   */
  isGameComplete(): boolean {
    return this.isComplete;
  }

  /**
   * Get game results (if complete).
   */
  getResults(): PlayerResult[] | undefined {
    return this.results;
  }
}
