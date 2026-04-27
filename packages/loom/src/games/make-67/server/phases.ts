import type { AvailableAction } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { MathAction, Operator } from "../state";
import { type MathState, OPERATORS, TARGET } from "../state";
import { evaluate } from "./helpers";

const { phase, action } = createGameFactories<MathState, MathAction>();

export const phases = {
  playing: phase({
    async onEnter(services, state) {
      // Generate a solvable puzzle
      const puzzle = await generatePuzzle(services);
      state.numbers = puzzle.numbers;
      state.solution = puzzle.solution;
      state.operators = puzzle.numbers.slice(0, -1).map(() => null);
      state.timerStartedAt = await services.date.now();
      return { state };
    },

    async getActions(_services, state, playerId) {
      if (state.solved) return [];
      if (!state.players.some((p) => p.id === playerId)) return [];

      const actions: AvailableAction<MathAction>[] = [];

      // Allow setting each operator slot
      for (let i = 0; i < state.operators.length; i++) {
        for (const op of OPERATORS) {
          actions.push(
            action({
              name: "set_operator",
              label: `Set slot ${i + 1} to ${op}`,
              data: { index: i, operator: op },
            }),
          );
        }
      }

      // Allow submitting if all operators are filled
      const submitActions: AvailableAction<MathAction>[] = [];
      if (state.operators.every((op) => op !== null)) {
        submitActions.push(action({ name: "submit", label: "Submit Answer" }));
      }

      // Always allow giving up
      const giveUpAction: AvailableAction<MathAction>[] = [
        action({ name: "give_up", label: "Give Up" }),
      ];

      return [...actions, ...submitActions, ...giveUpAction];
    },

    async onAction(services, state, _playerId, action) {
      if (action.name === "set_operator") {
        const { index, operator } = action.data;
        if (index >= 0 && index < state.operators.length) {
          state.operators[index] = operator;
        }
        return { state };
      }

      if (action.name === "submit") {
        state.attempts++;
        const result = evaluate(state.numbers, state.operators as Operator[]);

        if (result === TARGET) {
          state.solved = true;
          state.timerEndedAt = await services.date.now();
          await services.events.playSound("win-fanfare");
          await services.events.toast({ message: "You got 67! 🎉", type: "success" });

          const timeSeconds =
            state.timerEndedAt && state.timerStartedAt
              ? Math.floor((state.timerEndedAt - state.timerStartedAt) / 1000)
              : 0;

          return {
            state,
            complete: true,
            results: state.players.map((p) => ({
              playerId: p.id,
              outcome: "win" as const,
              score: Math.max(1000 - state.attempts * 100 - timeSeconds, 100),
              timeSeconds,
            })),
          };
        } else {
          await services.events.playSound("buzz");
          const diff = result !== null ? result - TARGET : 0;
          const hint =
            result !== null
              ? diff > 0
                ? `Too high by ${diff}`
                : `Too low by ${Math.abs(diff)}`
              : "Invalid expression";
          await services.events.toast({ message: hint, type: "error" });
        }

        return { state };
      }

      if (action.name === "give_up") {
        state.gaveUp = true;
        state.timerEndedAt = await services.date.now();
        await services.events.playSound("lose-sound");
        await services.events.toast({ message: "Better luck next time!", type: "error" });

        const timeSeconds =
          state.timerEndedAt && state.timerStartedAt
            ? Math.floor((state.timerEndedAt - state.timerStartedAt) / 1000)
            : 0;

        return {
          state,
          complete: true,
          results: state.players.map((p) => ({
            playerId: p.id,
            outcome: "loss" as const,
            score: 0,
            timeSeconds,
          })),
        };
      }

      return { state };
    },
  }),
};

interface PuzzleConfig {
  numbers: number[];
  solution: Operator[];
}

async function generatePuzzle(services: {
  random: {
    randomInt: (min: number, max: number) => Promise<number>;
    shuffle: <T>(arr: T[]) => Promise<T[]>;
  };
}): Promise<PuzzleConfig> {
  // Generate 5 numbers that can combine to make 67
  // We'll use a mix of small and medium numbers
  const baseNumbers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 15, 20, 25];
  const shuffled = await services.random.shuffle([...baseNumbers]);

  // Pick 5 numbers
  const candidates = shuffled.slice(0, 8);

  // Find a valid combination that equals 67
  const validPuzzle = findValidPuzzle(candidates);

  if (validPuzzle) {
    return validPuzzle;
  }

  // Fallback: use a known solvable puzzle
  // 10 × 7 - 4 + 1 = 70-4=66, 66+1=67 ✓ [10, 7, 4, 1] with [×, -, +]
  return { numbers: [10, 7, 4, 1], solution: ["×", "-", "+"] };
}

function findValidPuzzle(candidates: number[]): PuzzleConfig | null {
  // Try to find 4 numbers from candidates that can make 67
  const ops: Operator[] = ["+", "-", "×", "÷"];

  for (let a = 0; a < candidates.length; a++) {
    for (let b = 0; b < candidates.length; b++) {
      if (b === a) continue;
      for (let c = 0; c < candidates.length; c++) {
        if (c === a || c === b) continue;
        for (let d = 0; d < candidates.length; d++) {
          if (d === a || d === b || d === c) continue;

          const nums = [candidates[a], candidates[b], candidates[c], candidates[d]];

          // Try all operator combinations
          for (const op1 of ops) {
            for (const op2 of ops) {
              for (const op3 of ops) {
                const result = evaluate(nums, [op1, op2, op3]);
                if (result === TARGET) {
                  return { numbers: nums, solution: [op1, op2, op3] };
                }
              }
            }
          }
        }
      }
    }
  }

  return null;
}
