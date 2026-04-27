import type { PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { ConnectionsPuzzle } from "../index";
import type { ConnectionsAction, ConnectionsState } from "../state";
import { checkGuess, computeScore, isDuplicateGuess, isOneAway } from "./helpers";

const { phase, action } = createGameFactories<ConnectionsState, ConnectionsAction>();

export const phases = {
  playing: phase({
    async getActions(_services, state, playerId) {
      if (state.board.length === 0 || playerId !== state.players[0]?.id) return [];
      return [
        action({
          name: "guess",
          label: "Submit guess",
          description: "Select 4 words that belong to the same category",
          input: {
            indices: {
              type: "select",
              options: state.board.map((word, i) => ({ id: String(i), label: word.word })),
              min: 4,
              max: 4,
            },
          },
        }),
      ];
    },

    async onEnter(services, state): Promise<PhaseResult<ConnectionsState>> {
      const allPuzzles = await services.content.list<ConnectionsPuzzle>("puzzle");

      // RandomService API:
      // - randomChoice(array) - picks one random element from array
      // - randomInt(min, max) - random integer in range [min, max] inclusive
      // - shuffle(array) - shuffles array randomly
      // - coinFlip() - returns random boolean
      // Common mistake: using randomId() (doesn't exist - use randomInt)
      const item = await services.random.randomChoice(allPuzzles);
      const puzzle = item.value;

      state.categories = puzzle.groups
        .sort((a, b) => a.difficulty - b.difficulty)
        .map((g) => ({
          name: g.category.toUpperCase(),
          words: g.words.map((w) => w.toUpperCase()),
          difficulty: Math.min(3, Math.max(0, g.difficulty)) as 0 | 1 | 2 | 3,
        }));

      const allWords = state.categories.flatMap((cat, catIndex) =>
        cat.words.map((word) => ({ word, categoryIndex: catIndex })),
      );

      // shuffle returns a new shuffled array (doesn't mutate original)
      state.board = await services.random.shuffle(allWords);
      state.mistakesRemaining = 4;
      state.solvedCategories = [];
      state.previousGuesses = [];

      // date service returns a Date object (not a string)
      // You can call .getTime(), .getDate(), etc. on the result
      // Common mistake: calling .getDate() on a string (should be Date object)
      state.timerStartedAt = await services.date.now();

      return { state };
    },

    async onAction(services, state, _playerId, action): Promise<PhaseResult<ConnectionsState>> {
      if (action.name !== "guess") return { state };

      const rawIndices = action.data;
      if (!Array.isArray(rawIndices) || rawIndices.length !== 4) {
        return { state };
      }

      const selectedIndices = rawIndices.map((i) => (typeof i === "string" ? parseInt(i, 10) : i));
      const validIndices = selectedIndices.every(
        (i) => typeof i === "number" && !Number.isNaN(i) && i >= 0 && i < state.board.length,
      );
      if (!validIndices) return { state };

      if (isDuplicateGuess(state, selectedIndices)) {
        await services.events.toast({ message: "Already guessed!", type: "error" });
        return { state };
      }

      state.previousGuesses.push([...selectedIndices].sort((a, b) => a - b));

      const matchedCategory = checkGuess(state, selectedIndices);

      if (matchedCategory !== null) {
        state.solvedCategories.push(matchedCategory);
        await services.events.log(`Solved: ${state.categories[matchedCategory].name}`);

        const sortedDesc = [...selectedIndices].sort((a, b) => b - a);
        for (const i of sortedDesc) {
          state.board.splice(i, 1);
        }

        await services.events.playSound("chime");

        if (state.solvedCategories.length === state.categories.length) {
          const now = await services.date.now();
          const score = computeScore(state, now);
          return {
            state,
            complete: true,
            results: [
              {
                playerId: state.players[0].id,
                outcome: "win",
                score,
              },
            ],
          };
        }

        return { state };
      }

      // Wrong guess
      const oneAway = isOneAway(state, selectedIndices);
      const guessedWords = selectedIndices.map((i) => state.board[i].word).join(", ");
      await services.events.log(`Wrong guess: ${guessedWords}${oneAway ? " (one away)" : ""}`);
      if (oneAway) {
        await services.events.toast({ message: "One away!", type: "info" });
      }

      state.mistakesRemaining -= 1;
      await services.events.playSound("buzz");
      await services.events.animate("mistakes", "shake");

      if (state.mistakesRemaining <= 0) {
        // Reveal all remaining categories
        for (let i = 0; i < state.categories.length; i++) {
          if (!state.solvedCategories.includes(i)) {
            state.solvedCategories.push(i);
          }
        }
        state.board = [];

        return {
          state,
          complete: true,
          results: [
            {
              playerId: state.players[0].id,
              outcome: "loss",
              score: 0,
            },
          ],
        };
      }

      return { state };
    },
  }),
};
