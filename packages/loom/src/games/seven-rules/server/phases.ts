import type { PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import {
  allRequirementsSatisfied,
  checkAllRequirements,
  computeScore,
  generateRequirements,
  RULE_COUNT,
} from "../helpers";
import type { SevenRulesAction, SevenRulesState } from "../state";

const { phase, action } = createGameFactories<SevenRulesState, SevenRulesAction>();

export const phases = {
  playing: phase({
    async getActions(_services, state, playerId) {
      if (state.solved || playerId !== state.players[0]?.id) return [];
      return [
        action({
          name: "guess",
          label: "Enter a word",
          input: {
            value: { type: "text", minLength: 2, maxLength: 15 },
          },
        }),
        action({ name: "give_up", label: "Give up" }),
      ];
    },

    async onEnter(services, state): Promise<PhaseResult<SevenRulesState>> {
      const puzzle = await generateRequirements(services, state);
      state.requirements = puzzle.requirements;
      state.targetWord = puzzle.targetWord;
      state.timerStartedAt = await services.date.now();
      return { state };
    },

    async onAction(services, state, _playerId, action): Promise<PhaseResult<SevenRulesState>> {
      if (action.name === "give_up") {
        state.timerEndedAt = await services.date.now();
        state.winningWord = state.targetWord;
        await services.events.toast({
          message: `The answer was: ${state.targetWord}`,
          type: "info",
        });
        await services.events.playSound("lose-sound");
        return {
          state,
          complete: true,
          results: [{ playerId: state.players[0].id, outcome: "loss", score: 0 }],
        };
      }

      if (action.name !== "guess") return { state };
      if (!action.data) return { state };

      const guess = action.data.trim().toUpperCase();

      if (!/^[A-Z]+$/.test(guess)) {
        await services.events.toast({ message: "Only letters allowed", type: "error" });
        await services.events.playSound("buzz");
        return { state };
      }

      if (guess.length < 2) {
        await services.events.toast({ message: "Word too short", type: "error" });
        await services.events.playSound("buzz");
        return { state };
      }

      const isValid = await services.words.isValidWord(guess);
      if (!isValid) {
        await services.events.toast({ message: `"${guess}" is not a valid word`, type: "error" });
        await services.events.playSound("buzz");
        return { state };
      }

      const results = checkAllRequirements(guess, state.requirements);
      const timestamp = await services.date.now();

      state.guesses.push({ word: guess, results, timestamp });

      if (allRequirementsSatisfied(results)) {
        state.solved = true;
        state.winningWord = guess;
        state.timerEndedAt = timestamp;
        await services.events.playSound("win-fanfare");
        const score = computeScore(
          state.timerStartedAt ?? 0,
          state.timerEndedAt,
          state.guesses.length,
        );
        return {
          state,
          complete: true,
          results: [{ playerId: state.players[0].id, outcome: "win", score }],
        };
      }

      const passCount = results.filter((r) => r).length;
      await services.events.toast({
        message: `${guess} — ${passCount}/${RULE_COUNT} rules`,
        type: "error",
      });
      await services.events.playSound("buzz");

      return { state };
    },
  }),
};
