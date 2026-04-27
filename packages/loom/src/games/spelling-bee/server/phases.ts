import type { PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { SpellingBeeAction, SpellingBeeReactState } from "../state";
import { isValidWord, scoreWord } from "./helpers";

const { phase, action, helper } = createGameFactories<SpellingBeeReactState, SpellingBeeAction>();

const handleSubmit = helper(
  async (services, state, word: string): Promise<PhaseResult<SpellingBeeReactState>> => {
    const upperWord = word.toUpperCase();

    if (upperWord.length < 4) {
      await services.events.log(`Tried "${upperWord}" — too short`);
      await services.events.toast({ message: "Too short! Need 4+ letters", type: "error" });
      await services.events.playSound("buzz");
      return { state };
    }

    if (!upperWord.includes(state.centerLetter)) {
      await services.events.log(
        `Tried "${upperWord}" — missing center letter ${state.centerLetter}`,
      );
      await services.events.toast({ message: "Missing center letter!", type: "error" });
      await services.events.playSound("buzz");
      return { state };
    }

    if (state.foundWords.includes(upperWord)) {
      await services.events.log(`Tried "${upperWord}" — already found`);
      await services.events.toast({ message: "Already found!", type: "error" });
      await services.events.playSound("buzz");
      return { state };
    }

    const allLetters = new Set([state.centerLetter, ...state.surroundingLetters]);
    const validation = isValidWord(upperWord, allLetters);

    if (!validation.valid) {
      await services.events.log(`Tried "${upperWord}" — ${validation.reason || "invalid"}`);
      await services.events.toast({ message: validation.reason || "Invalid word", type: "error" });
      await services.events.playSound("buzz");
      return { state };
    }

    if (!(await services.words.isValidWord(upperWord))) {
      await services.events.log(`Tried "${upperWord}" — not a word`);
      await services.events.toast({ message: "Not a word!", type: "error" });
      await services.events.playSound("buzz");
      return { state };
    }

    const points = scoreWord(upperWord, allLetters);
    state.foundWords.push(upperWord);
    state.score += points;
    await services.events.log(`Found "${upperWord}" +${points}pts (total: ${state.score})`);

    const isPangram = new Set(upperWord.split("")).size === allLetters.size;
    if (isPangram) {
      await services.events.toast({ message: `Pangram! +${points} points`, type: "success" });
    } else {
      await services.events.toast({ message: `+${points} points`, type: "success" });
    }
    await services.events.playSound("chime");

    if (state.score >= state.maxScore) {
      state.gameOver = true;
      await services.events.toast({ message: "Queen Bee! You found all words!", type: "success" });
      await services.events.playSound("win-fanfare");
      return {
        state,
        complete: true,
        results: [{ playerId: state.players[0].id, outcome: "win", score: state.score }],
      };
    }

    return { state };
  },
);

export const phases = {
  playing: phase({
    async getActions(_services, state, _playerId) {
      if (state.gameOver) return [];

      if (state.pendingGiveUp) {
        return [
          action({ name: "confirm_give_up", label: "Yes, I Surrender" }),
          action({ name: "cancel_give_up", label: "Go Back" }),
        ];
      }

      return [
        action({
          name: "submit",
          label: "Submit a word",
          input: { value: { type: "text", minLength: 4 } },
        }),
        action({ name: "shuffle", label: "Shuffle letters" }),
        action({ name: "give_up", label: "Give Up" }),
      ];
    },

    async onEnter(services, state): Promise<PhaseResult<SpellingBeeReactState>> {
      if (state.maxScore === 0) {
        const allLetters = new Set([state.centerLetter, ...state.surroundingLetters]);
        const validWords = await services.words.getAnagrams(Array.from(allLetters).join(""), {
          minLength: 4,
          allowReuse: true,
          mustInclude: state.centerLetter,
          limit: 1000,
        });

        state.maxScore = validWords.reduce((total: number, word: string) => {
          return total + scoreWord(word, allLetters);
        }, 0);
      }

      return { state };
    },

    async onAction(
      services,
      state,
      _playerId,
      action,
    ): Promise<PhaseResult<SpellingBeeReactState>> {
      if (action.name === "submit") {
        if (!action.data) return { state };
        return handleSubmit(services, state, action.data);
      }

      if (action.name === "give_up") {
        state.pendingGiveUp = true;
        return { state };
      }

      if (action.name === "confirm_give_up") {
        await services.events.playSound("lose-sound");
        return {
          state,
          complete: true,
          results: [{ playerId: state.players[0].id, outcome: "quit", score: state.score }],
        };
      }

      if (action.name === "cancel_give_up") {
        state.pendingGiveUp = false;
        return { state };
      }

      if (action.name === "shuffle") {
        state.surroundingLetters = await services.random.shuffle(state.surroundingLetters);
        return { state };
      }

      return { state };
    },
  }),
};
