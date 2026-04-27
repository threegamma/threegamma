import { serializeValue } from "./serialize";
import type { Game } from "./types/Game";
import type { GameState, Player, PlayerResult } from "./types/GameState";
import type { AvailableAction, GameAction, Phase, PhaseResult } from "./types/Phase";
import type { ServiceContext } from "./types/Services";

/**
 * Runtime that manages game state and phase stack.
 * Games provide configuration, LoomRoom handles execution.
 *
 * This is a dependency-injection version that accepts services via constructor.
 * Both Node.js and Deno runtimes can use this class by providing their own
 * service implementations.
 */
export class LoomRoom<TState extends GameState> {
  private game: Game<TState>;
  private phaseStack: string[] = [];
  protected state!: TState;
  private services: ServiceContext<TState>;
  private isComplete = false;

  constructor(game: Game<TState>, services: ServiceContext<TState>) {
    this.game = game;
    this.services = services;
    this.validatePhases();
  }

  /**
   * Validate that all phases are properly configured.
   */
  private validatePhases(): void {
    const phaseIds = Object.keys(this.game.runtime.phases);

    if (!this.game.runtime.phases[this.game.runtime.initialPhase]) {
      throw new Error(
        `Initial phase "${this.game.runtime.initialPhase}" not found in phases. ` +
          `Available phases: ${phaseIds.join(", ")}`,
      );
    }
  }

  /**
   * Initialize game state with players.
   */
  async onCreate(players: Player[], settingsOverride?: Record<string, unknown>): Promise<void> {
    const settings = this.game.runtime.settings
      ? this.game.runtime.settings.parse(settingsOverride ?? {})
      : (settingsOverride ?? {});

    this.state = await this.game.runtime.setup(this.services, players, settings as never);
    this.phaseStack = [this.game.runtime.initialPhase];

    await this.enterCurrentPhase();
  }

  /**
   * Handle a player action from the client.
   */
  async onAction(playerId: number, action: GameAction): Promise<PhaseResult<TState>> {
    const phase = this.getCurrentPhase();
    if (!phase.onAction) {
      throw new Error(`Phase "${this.getCurrentPhaseId()}" does not handle actions`);
    }

    const result = await phase.onAction(this.services, this.state, playerId, action);
    await this.applyPhaseResult(result);
    return result;
  }

  async getPlayerActions(playerId: number): Promise<AvailableAction[]> {
    const phase = this.getCurrentPhase();
    return await phase.getActions(this.services, this.state, playerId);
  }

  /**
   * Handle player resignation.
   */
  async onResign(playerId: number): Promise<PhaseResult<TState>> {
    if (this.game.runtime.onResign) {
      const result = await this.game.runtime.onResign(this.services, this.state, playerId);
      await this.applyPhaseResult(result);
      return result;
    }

    // Default resign behavior: resigning player loses, others win
    const results: PlayerResult[] = this.state.players.map((player) => ({
      playerId: player.id,
      outcome: player.id === playerId ? "quit" : "win",
    }));

    const result: PhaseResult<TState> = {
      state: this.state,
      complete: true,
      results,
    };

    this.isComplete = true;
    return result;
  }

  /**
   * Get client-visible state for a specific player (react-mode games).
   */
  async getClientState(playerId: number): Promise<Record<string, unknown>> {
    if (this.game.runtime.clientState) {
      const raw = await this.game.runtime.clientState(
        this.state,
        playerId,
        this.isComplete,
        this.getCurrentPhaseId(),
        this.services,
      );
      const serialized: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(raw)) {
        serialized[key] = serializeValue(value);
      }
      return serialized;
    }

    const serialized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(this.state)) {
      serialized[key] = serializeValue(value);
    }
    return serialized;
  }

  /**
   * Get current game state (full, unfiltered).
   */
  getState(): TState {
    return this.state;
  }

  /**
   * Set game state directly (used for hydration from stored state).
   */
  setState(state: TState): void {
    this.state = state;
  }

  /**
   * Get current phase ID (top of stack).
   */
  getCurrentPhaseId(): string {
    return this.phaseStack[this.phaseStack.length - 1];
  }

  /**
   * Get current phase stack (for hydration/debugging).
   */
  getPhaseStack(): string[] {
    return [...this.phaseStack];
  }

  /**
   * Set phase stack directly (used for hydration from stored state).
   */
  setPhaseStack(stack: string[]): void {
    if (stack.length === 0) {
      throw new Error("Phase stack cannot be empty");
    }
    for (const phaseId of stack) {
      if (!this.game.runtime.phases[phaseId]) {
        throw new Error(`Phase "${phaseId}" not found`);
      }
    }
    this.phaseStack = [...stack];
  }

  /**
   * Get completion status.
   */
  getIsComplete(): boolean {
    return this.isComplete;
  }

  /**
   * Set completion status (used for hydration from stored state).
   */
  setIsComplete(complete: boolean): void {
    this.isComplete = complete;
  }

  /**
   * Get the game definition.
   */
  getGame(): Game<TState> {
    return this.game;
  }

  private getCurrentPhase(): Phase<TState> {
    const phaseId = this.getCurrentPhaseId();
    const phase = this.game.runtime.phases[phaseId];
    if (!phase) {
      throw new Error(`Phase "${phaseId}" not found`);
    }
    return phase;
  }

  private async applyPhaseResult(result: PhaseResult<TState>): Promise<void> {
    this.validatePhaseResultKeys(result);
    this.state = result.state;

    if (result.complete) {
      this.isComplete = true;
    }

    if (result.reset) {
      this.phaseStack = [result.reset];
      await this.enterCurrentPhase();
    } else if (result.pop) {
      this.phaseStack.pop();
      if (this.phaseStack.length === 0) {
        this.phaseStack.push(this.game.runtime.initialPhase);
      }
      await this.enterCurrentPhase();
    } else if (result.push) {
      if (!this.game.runtime.phases[result.push]) {
        throw new Error(`Cannot push unknown phase "${result.push}"`);
      }
      this.phaseStack.push(result.push);
      await this.enterCurrentPhase();
    }
  }

  private static readonly VALID_PHASE_RESULT_KEYS = new Set([
    "state",
    "push",
    "pop",
    "reset",
    "complete",
    "results",
  ]);

  private validatePhaseResultKeys(result: PhaseResult<TState>): void {
    const unknownKeys = Object.keys(result).filter((k) => !LoomRoom.VALID_PHASE_RESULT_KEYS.has(k));
    if (unknownKeys.length > 0) {
      throw new Error(
        `Unknown keys in PhaseResult: ${unknownKeys.join(", ")}. ` +
          `Phase transitions use "push", "pop", or "reset".`,
      );
    }
  }

  private async enterCurrentPhase(): Promise<void> {
    const phase = this.getCurrentPhase();
    if (phase.onEnter) {
      const result = await phase.onEnter(this.services, this.state);
      await this.applyPhaseResult(result);
    }
  }
}
