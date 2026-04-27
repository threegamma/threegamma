import type { Game } from "../sdk/core/Game";
import type { GameState, Player, PlayerResult } from "../sdk/core/GameState";
import type { AvailableAction, GameAction, Phase, PhaseResult } from "../sdk/core/Phase";
import { serializeValue } from "../sdk/core/serialize";
import type { ServiceContext } from "../sdk/core/services";
import { createEffectService, createNoopEffectService } from "./services/EffectServiceImpl";
import { noopEvents } from "./services/EventServiceImpl";
import { noopRandom } from "./services/RandomServiceImpl";

/**
 * Runtime that manages game state and phase stack.
 * Games provide configuration, Room handles execution.
 */
export class LoomRoom<TState extends GameState, TAction extends GameAction = GameAction> {
  private game: Game<TState, TAction>;
  private phaseStack: string[] = [];
  protected state!: TState;
  private services: ServiceContext<TState>;
  private isComplete = false;

  constructor(game: Game<TState, TAction>, services: ServiceContext<TState>) {
    this.game = game;

    this.services = {
      ...services,
      effects: game.runtime.effects
        ? createEffectService(game.runtime.effects)
        : createNoopEffectService<TState>(),
      events: services.events || noopEvents,
      random: services.random || noopRandom,
    };

    this.validatePhases();
  }

  private validatePhases(): void {
    const phaseIds = Object.keys(this.game.runtime.phases);

    if (!this.game.runtime.phases[this.game.runtime.initialPhase]) {
      throw new Error(
        `Initial phase "${this.game.runtime.initialPhase}" not found in phases. ` +
          `Available phases: ${phaseIds.join(", ")}`,
      );
    }
  }

  async onCreate(players: Player[], settingsOverride?: Record<string, unknown>): Promise<void> {
    const settings = this.game.runtime.settings
      ? this.game.runtime.settings.parse(settingsOverride ?? {})
      : (settingsOverride ?? {});

    this.state = await this.game.runtime.setup(this.services, players, settings as never);

    this.phaseStack = [this.game.runtime.initialPhase];

    await this.enterCurrentPhase();
  }

  async onAction(playerId: number, action: TAction): Promise<PhaseResult<TState>> {
    if (this.isComplete) {
      return { state: this.state };
    }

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
    if (!phase.getActions) return [];
    return await phase.getActions(this.services, this.state, playerId);
  }

  async onResign(playerId: number): Promise<PhaseResult<TState>> {
    if (this.game.runtime.onResign) {
      const result = await this.game.runtime.onResign(this.services, this.state, playerId);
      await this.applyPhaseResult(result);
      return result;
    }

    const stateWithScore = this.state as { score?: number; scores?: Record<number, number> };
    const results: PlayerResult[] = this.state.players.map((player) => {
      const score =
        stateWithScore.scores?.[player.id] ??
        (this.state.players.length === 1 ? stateWithScore.score : undefined);

      return {
        playerId: player.id,
        outcome: player.id === playerId ? "quit" : "win",
        score,
      };
    });

    const result: PhaseResult<TState> = {
      state: this.state,
      complete: true,
      results,
    };

    this.isComplete = true;

    return result;
  }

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

  getState(): TState {
    return this.state;
  }

  setState(state: TState): void {
    this.state = state;
  }

  getCurrentPhaseId(): string {
    return this.phaseStack[this.phaseStack.length - 1];
  }

  getPhaseStack(): string[] {
    return [...this.phaseStack];
  }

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

  getIsComplete(): boolean {
    return this.isComplete;
  }

  setIsComplete(complete: boolean): void {
    this.isComplete = complete;
  }

  getGame(): Game<TState, TAction> {
    return this.game;
  }

  private getCurrentPhase(): Phase<TState, TAction> {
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
