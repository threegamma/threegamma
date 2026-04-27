import { LoomBotClient } from "../runtime/bot/LoomBotClient";
import type { BotObservation } from "../runtime/bot/types";
import { LoomRoom } from "../runtime/Room";
import {
  createNoopEffectService,
  noopContent,
  noopDate,
  noopEmbeddings,
  noopEvents,
  noopImages,
  noopLLM,
  noopPlayerContent,
  noopTopics,
  noopVoting,
} from "../runtime/services/NoopServices";
import { createRandomService } from "../runtime/services/RandomServiceImpl";
import { createWordService } from "../runtime/services/WordServiceImpl";
import type { Game } from "../sdk/core/Game";
import type { GameState, Player } from "../sdk/core/GameState";
import type { GameAction, Phase } from "../sdk/core/Phase";
import type { ServiceContext } from "../sdk/core/services";
import type { RandomService } from "../sdk/core/services/RandomService";
import type { WordService } from "../sdk/core/services/WordService";
import type {
  LoomDigitsInput,
  LoomInput,
  LoomInputOption,
  LoomLettersInput,
  LoomMultiSelectInput,
  LoomNumberInput,
  LoomOptionsInput,
  LoomTextInput,
} from "./LoomInput";
import { aggregateReport } from "./report";
import type { SimulatedDateService } from "./services";
import type {
  ActionRecord,
  PhaseHandlerName,
  PhaseMetadata,
  RunOptions,
  SimulationReport,
  SimulationResult,
} from "./types";

/**
 * Bundled arguments for executeInteraction and its overrides.
 */
export interface InteractionContext<TState extends GameState = GameState> {
  client: LoomBotClient<TState>;
  playerId: number;
  inputs: LoomInput[];
  obs: BotObservation;
  words: WordService;
  phase: string;
  turn: number;
  consecutiveStale: number;
}

/**
 * Base class for game simulation. Each game extends this with a subclass
 * that provides service stubs and game-specific input generation.
 *
 * Drives games via inputs only (layout-based action extraction was removed
 * with the json view layer).
 */
export class SimulationHarness<
  TState extends GameState = GameState,
  TAction extends GameAction = GameAction,
> {
  protected game: Game<TState, TAction>;

  constructor(game: Game<TState, TAction>) {
    this.game = game;
  }

  protected createServiceOverrides(_random: RandomService): Partial<ServiceContext<TState>> {
    return {};
  }

  private buildServices(random: RandomService): {
    services: ServiceContext<TState>;
    dateTick?: () => void;
  } {
    const overrides = this.createServiceOverrides(random);
    const date = overrides.date ?? noopDate;

    const dateTick =
      "tick" in date && typeof (date as SimulatedDateService).tick === "function"
        ? () => (date as SimulatedDateService).tick()
        : undefined;

    const services: ServiceContext<TState> = {
      random,
      content: noopContent,
      playerContent: noopPlayerContent,
      date: noopDate,
      embeddings: noopEmbeddings,
      llm: noopLLM,
      effects: createNoopEffectService<TState>(),
      events: noopEvents,
      words: createWordService(random),
      topics: noopTopics,
      images: noopImages,
      voting: noopVoting,
      ...overrides,
    };

    return { services, dateTick };
  }

  getMaxTurns(): number {
    return 500;
  }

  getSmartRate(): number {
    return 0.8;
  }

  async generateTextInput(
    _inputId: string,
    _input: LoomTextInput,
    _state: Record<string, unknown>,
    _words: WordService,
  ): Promise<string | null> {
    return null;
  }

  generateNumberInput(
    _inputId: string,
    _input: LoomNumberInput,
    _state: Record<string, unknown>,
  ): number | null {
    return null;
  }

  generateLettersInput(
    _inputId: string,
    _input: LoomLettersInput,
    _state: Record<string, unknown>,
  ): string | null {
    return null;
  }

  generateMultiSelectInput(
    _inputId: string,
    _input: LoomMultiSelectInput,
    _state: Record<string, unknown>,
  ): string[] | null {
    return null;
  }

  onSimulationStart(): void {}

  getSimulatedMsPerTurn(): number {
    return 2000;
  }

  async run(count: number, options?: RunOptions): Promise<SimulationReport> {
    const results: SimulationResult[] = [];
    const startTime = performance.now();

    for (let i = 0; i < count; i++) {
      const result = await this.runSingle(i, options);
      results.push(result);
    }

    const totalDurationMs = performance.now() - startTime;
    return aggregateReport(
      this.game.manifest.name,
      results,
      totalDurationMs,
      this.extractPhaseMetadata(),
    );
  }

  private extractPhaseMetadata(): PhaseMetadata {
    const phases = this.game.runtime.phases;
    const allPhases = Object.keys(phases);
    const handlers: Record<string, PhaseHandlerName[]> = {};

    for (const [id, phase] of Object.entries(phases) as [string, Phase<TState, TAction>][]) {
      const h: PhaseHandlerName[] = [];
      if (phase.onAction) h.push("onAction");
      if (phase.onEnter) h.push("onEnter");
      handlers[id] = h;
    }

    return { allPhases, handlers };
  }

  protected async runSingle(id: number, options?: RunOptions): Promise<SimulationResult> {
    this.onSimulationStart();

    const maxTurns = options?.maxTurns ?? this.getMaxTurns();
    const playerCount = this.getPlayerCount();

    const random = createRandomService();
    const { services } = this.buildServices(random);
    const room = new LoomRoom<TState, TAction>(this.game, services);
    const client = new LoomBotClient<TState, TAction>(room);

    const players: Player[] = Array.from({ length: playerCount }, (_, i) => ({
      id: i + 1,
      username: `Player${i + 1}`,
    }));

    const phaseHistory: string[] = [];
    const actionHistory: ActionRecord[] = [];
    const staleCount = 0;
    let turn = 0;
    const startTime = performance.now();

    try {
      await client.create(players);
      const initialPhase = room.getCurrentPhaseId();
      phaseHistory.push(initialPhase);

      while (turn < maxTurns) {
        turn++;

        const anyPlayerActed = false;

        for (const player of players) {
          const obs = await client.observe(player.id);

          if (obs.complete) {
            return this.buildResult(id, "completed", turn, startTime, {
              phaseHistory,
              actionHistory,
              staleCount,
              results: obs.results,
            });
          }

          const currentPhase = obs.phase;
          if (phaseHistory[phaseHistory.length - 1] !== currentPhase) {
            phaseHistory.push(currentPhase);
          }
        }

        if (!anyPlayerActed) {
          return this.buildResult(id, "dead_end", turn, startTime, {
            phaseHistory,
            actionHistory,
            staleCount,
          });
        }
      }

      return this.buildResult(id, "max_turns", turn, startTime, {
        phaseHistory,
        actionHistory,
        staleCount,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const currentPhase = (() => {
        try {
          return room.getCurrentPhaseId();
        } catch {
          return phaseHistory[phaseHistory.length - 1] ?? "unknown";
        }
      })();

      return this.buildResult(id, "error", turn, startTime, {
        phaseHistory,
        actionHistory,
        staleCount,
        error: { message, turn, phase: currentPhase },
      });
    }
  }

  protected async executeInteraction(
    ctx: InteractionContext<TState>,
  ): Promise<ActionRecord | null> {
    const { client, playerId, inputs, obs, words, phase, turn } = ctx;

    if (inputs.length > 0) {
      return this.executeInput(client, playerId, inputs, obs, words, phase, turn);
    }

    return null;
  }

  protected async executeInput(
    client: LoomBotClient<TState>,
    playerId: number,
    inputs: LoomInput[],
    obs: BotObservation,
    words: WordService,
    phase: string,
    turn: number,
  ): Promise<ActionRecord | null> {
    const nonOptions = inputs.filter((i) => i.type !== "options");
    const input =
      nonOptions.length > 0 && Math.random() < 0.8
        ? nonOptions[Math.floor(Math.random() * nonOptions.length)]
        : inputs[Math.floor(Math.random() * inputs.length)];

    const value = await this.generateInputValue(input, obs, words);
    if (value === null) return null;

    await client.action(playerId, { name: input.id, data: value as string | number });

    return {
      turn,
      playerId,
      phase,
      type: "input",
      inputId: input.id,
      inputValue: value,
      stale: false,
    };
  }

  protected async generateInputValue(
    input: LoomInput,
    obs: BotObservation,
    words: WordService,
  ): Promise<string | number | string[] | null> {
    switch (input.type) {
      case "options":
        return this.generateOptionsValue(input);

      case "text":
        return this.generateTextValue(input, obs, words);

      case "number":
        return this.generateNumberValue(input, obs);

      case "letters":
        return this.generateLettersValue(input, obs);

      case "digits":
        return this.generateDigitsValue(input);

      case "multi-select": {
        const state = obs.state as Record<string, unknown>;
        const custom = this.generateMultiSelectInput(input.id, input, state);
        if (custom !== null) return custom;
        return this.generateMultiSelectValue(input);
      }

      default:
        return null;
    }
  }

  protected generateOptionsValue(input: LoomOptionsInput): string | null {
    const options: LoomInputOption[] = [];

    if (input.primary && !input.primary.disabled) {
      options.push(input.primary);
    }
    if (input.secondary) {
      for (const opt of input.secondary) {
        if (!opt.disabled) {
          options.push(opt);
        }
      }
    }

    if (options.length === 0) return null;
    return options[Math.floor(Math.random() * options.length)].id;
  }

  private async generateTextValue(
    input: LoomTextInput,
    obs: BotObservation,
    words: WordService,
  ): Promise<string | null> {
    const state = obs.state as Record<string, unknown>;

    const custom = await this.generateTextInput(input.id, input, state, words);
    if (custom !== null) return custom;

    if (Math.random() < 0.95) {
      try {
        const length = input.maxLength ?? 5;
        const word = await words.getRandomWord({ length, frequency: "common" });
        return word.toUpperCase();
      } catch {
        // Fall through to random letters
      }
    }

    const len = input.maxLength ?? 5;
    let result = "";
    for (let i = 0; i < len; i++) {
      result += String.fromCharCode(65 + Math.floor(Math.random() * 26));
    }
    return result;
  }

  private generateNumberValue(input: LoomNumberInput, obs: BotObservation): number | null {
    const state = obs.state as Record<string, unknown>;

    const custom = this.generateNumberInput(input.id, input, state);
    if (custom !== null) return custom;

    const min = input.min ?? 0;
    const max = input.max ?? 100;
    const step = input.step ?? 1;

    if (step <= 0) return min;

    const steps = Math.floor((max - min) / step);
    const randomStep = Math.floor(Math.random() * (steps + 1));
    return min + step * randomStep;
  }

  private generateLettersValue(input: LoomLettersInput, obs: BotObservation): string | null {
    const state = obs.state as Record<string, unknown>;

    const custom = this.generateLettersInput(input.id, input, state);
    if (custom !== null) return custom;

    const ALL_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const available = ALL_LETTERS.split("").filter((ch) => {
      const letterState = input.letters[ch] ?? input.letters[ch.toLowerCase()];
      return !letterState?.disabled;
    });

    if (available.length === 0) return null;
    return available[Math.floor(Math.random() * available.length)];
  }

  private generateDigitsValue(input: LoomDigitsInput): string | null {
    const ALL_DIGITS = "0123456789";
    const available = ALL_DIGITS.split("").filter((d) => {
      const digitState = input.digits[d];
      return !digitState?.disabled;
    });

    if (available.length === 0) return null;
    return available[Math.floor(Math.random() * available.length)];
  }

  private generateMultiSelectValue(input: LoomMultiSelectInput): string[] | null {
    const { targetIds } = input;
    if (targetIds.length === 0) return null;

    let count: number;
    if (input.count !== undefined) {
      count = input.count;
    } else if (input.min !== undefined && input.max !== undefined) {
      count = input.min + Math.floor(Math.random() * (input.max - input.min + 1));
    } else if (input.min !== undefined) {
      count = input.min;
    } else {
      count = 1;
    }

    count = Math.min(count, targetIds.length);

    const shuffled = [...targetIds].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, count);
  }

  protected buildActionRecord(
    turn: number,
    playerId: number,
    phase: string,
    type: "action" | "input",
    extra: Partial<ActionRecord>,
  ): ActionRecord {
    return { turn, playerId, phase, type, stale: false, ...extra };
  }

  protected buildRecord(
    ctx: InteractionContext<TState>,
    type: "action" | "input",
    extra: Partial<ActionRecord>,
  ): ActionRecord {
    return {
      turn: ctx.turn,
      playerId: ctx.playerId,
      phase: ctx.phase,
      type,
      stale: false,
      ...extra,
    };
  }

  private getPlayerCount(): number {
    const { minPlayers, maxPlayers } = this.game.manifest;
    if (minPlayers === maxPlayers) return minPlayers;
    return minPlayers + Math.floor(Math.random() * (maxPlayers - minPlayers + 1));
  }

  private buildResult(
    id: number,
    outcome: SimulationResult["outcome"],
    turnCount: number,
    startTime: number,
    data: {
      phaseHistory: string[];
      actionHistory: ActionRecord[];
      staleCount: number;
      results?: SimulationResult["results"];
      error?: SimulationResult["error"];
    },
  ): SimulationResult {
    return {
      id,
      outcome,
      turnCount,
      durationMs: performance.now() - startTime,
      phaseHistory: data.phaseHistory,
      actionHistory: data.actionHistory,
      staleCount: data.staleCount,
      results: data.results,
      error: data.error,
    };
  }
}
