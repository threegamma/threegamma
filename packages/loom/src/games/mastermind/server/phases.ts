import type { PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { MastermindAction, MastermindState, PegColor } from "../state";
import { CODE_LENGTH, COLORS } from "../state";
import { computeFeedback } from "./helpers";

const colorOptions = COLORS.map((c) => ({ id: c, label: c }));

const { phase, action } = createGameFactories<MastermindState, MastermindAction>();

export const phases = {
  guessing: phase({
    async getActions(_services, state, playerId) {
      if (state.gameOver || playerId !== state.players[0]?.id) return [];
      return [
        action({
          name: "guess",
          label: "Submit your guess",
          description: `Select ${CODE_LENGTH} colors in order`,
          input: {
            colors: { type: "select", options: colorOptions, min: CODE_LENGTH, max: CODE_LENGTH },
          },
        }),
      ];
    },

    async onEnter(services, state): Promise<PhaseResult<MastermindState>> {
      const code: PegColor[] = [];
      for (let i = 0; i < CODE_LENGTH; i++) {
        code.push(await services.random.randomChoice([...COLORS]));
      }
      state.secretCode = code;
      state.timerStartedAt = await services.date.now();
      return { state };
    },

    async onAction(services, state, _playerId, action): Promise<PhaseResult<MastermindState>> {
      if (action.name !== "guess") return { state };

      const guess = action.data;
      if (!Array.isArray(guess) || guess.length !== CODE_LENGTH) return { state };
      if (!guess.every((c) => (COLORS as readonly string[]).includes(c))) return { state };

      const feedback = computeFeedback(guess, state.secretCode);
      state.guesses.push({ colors: guess, feedback });
      await services.events.log(
        `Guess #${state.guesses.length}: ${guess.join(",")} → ${feedback.exact} exact, ${feedback.colorMatch} color match`,
      );

      const guessStr = guess.join(", ");
      await services.events.log(
        `Guess #${state.guesses.length}: ${guessStr} → ${feedback.exact} exact, ${feedback.colorMatch} color match`,
      );

      if (feedback.exact === CODE_LENGTH) {
        state.gameOver = true;
        state.won = true;
        state.timerEndedAt = await services.date.now();
        await services.events.playSound("win-fanfare");
        await services.events.toast({ message: "You cracked the code!", type: "success" });

        return {
          state,
          complete: true,
          results: [{ playerId: state.players[0].id, outcome: "win", score: state.guesses.length }],
        };
      }

      if (state.guesses.length >= state.maxGuesses) {
        state.gameOver = true;
        state.won = false;
        state.timerEndedAt = await services.date.now();
        await services.events.playSound("lose-sound");

        return {
          state,
          complete: true,
          results: [{ playerId: state.players[0].id, outcome: "loss" }],
        };
      }

      if (feedback.exact > 0) {
        await services.events.playSound("chime");
      } else if (feedback.colorMatch > 0) {
        await services.events.playSound("card-flip");
      } else {
        await services.events.playSound("buzz");
      }

      return { state };
    },
  }),
};
