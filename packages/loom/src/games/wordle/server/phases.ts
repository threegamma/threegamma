import type { PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import { evaluateGuess, isCorrectGuess } from "../helpers";
import type { WordleAction, WordleReactState } from "../state";

const { phase, action } = createGameFactories<WordleReactState, WordleAction>();

export const phases = {
  /**
   * Main guessing phase for Wordle.
   *
   * Phase structure:
   * - getActions() is REQUIRED - all Phase objects must implement this method
   * - onEnter() is OPTIONAL - runs when phase becomes active (setup logic)
   * - onAction() is OPTIONAL - handles player actions
   */
  guessing: phase({
    /**
     * Returns available actions for the player.
     *
     * REQUIRED METHOD: All Phase objects must implement getActions, even if they return [].
     *
     * @returns Promise<AvailableAction<WordleAction>[]> - Array of available actions
     *
     * AvailableAction structure:
     * - name: string - Action name (must match action type)
     * - label: string - Display text for the action
     * - description?: string - Optional longer description
     * - input?: InputConstraints - When user must provide a value
     * - data?: T["data"] - When action has pre-filled data (multiple choice)
     *
     * When to return []:
     * - Game is over
     * - Not the player's turn
     * - Non-interactive phases (setup, transitions)
     */
    async getActions(_services, state, playerId) {
      if (state.gameOver || playerId !== state.players[0]?.id) return [];
      return [
        action({
          name: "guess",
          label: `Submit a ${state.wordLength}-letter word guess`,
          // input defines constraints for user-provided values
          // type: "text" with minLength/maxLength validates the input
          input: {
            value: { type: "text", minLength: state.wordLength, maxLength: state.wordLength },
          },
        }),
      ];
    },

    /**
     * Runs when this phase becomes active (game start).
     *
     * OPTIONAL METHOD: Use for phase-specific initialization.
     *
     * Sets up:
     * - Secret word for the puzzle
     * - Timer start time using date service (returns Date object, not string)
     *
     * @returns PhaseResult<WordleReactState> - Updated state
     */
    async onEnter(services, state): Promise<PhaseResult<WordleReactState>> {
      state.secretWord = (
        await services.words.getRandomWord({ length: 5, frequency: "common" })
      ).toUpperCase();
      // date service returns a Date object (not a string)
      // Use .getTime(), .getDate(), etc. on the returned Date
      state.timerStartedAt = await services.date.now();
      return { state };
    },

    /**
     * Handles player actions.
     *
     * OPTIONAL METHOD: Implement to process player moves.
     *
     * Returns PhaseResult with:
     * - state: Updated game state (always required)
     * - complete?: boolean - Set to true when game ends
     * - results?: PlayerResult[] - Win/loss outcomes when complete is true
     * - Navigation (mutually exclusive):
     *   - push: "phaseName" - Push child phase onto stack
     *   - pop: true - Return to parent phase
     *   - reset: "phaseName" - Clear stack and start new phase
     *   (Note: No "nextPhase" field - use push/pop/reset)
     *
     * @returns PhaseResult<WordleReactState>
     */
    async onAction(services, state, _playerId, action): Promise<PhaseResult<WordleReactState>> {
      if (action.name !== "guess") {
        return { state };
      }

      if (!action.data) return { state };
      const guess = action.data.trim().toUpperCase();

      let errorMessage = "";
      if (!guess || guess.length !== state.wordLength) {
        errorMessage = `Word must be ${state.wordLength} letters`;
        await services.events.log(`Invalid guess: ${guess} (must be ${state.wordLength} letters)`);
      } else if (!/^[A-Z]+$/.test(guess)) {
        errorMessage = "Only letters allowed";
        await services.events.log(`Invalid guess: ${guess} (only letters allowed)`);
      } else if (!(await services.words.isValidWord(guess))) {
        errorMessage = `${guess} is not a valid word`;
        await services.events.log(`Invalid guess: ${guess} (not a valid word)`);
      } else if (state.guesses.some((g) => g.letters.map((l) => l.char).join("") === guess)) {
        errorMessage = "Already guessed that word";
        await services.events.log(`Invalid guess: ${guess} (already guessed)`);
      }

      if (errorMessage) {
        // EventsService API:
        // - toast({ message, type }) - shows user notification (type: "info" | "success" | "error")
        // - playSound(soundSlug) - plays built-in sound effect
        // - log(message) - logs to game history/transcript
        // - animate(elementId, animation) - triggers animation on element
        await services.events.toast({
          message: errorMessage,
          type: "error",
        });
        await services.events.playSound("buzz");
        return { state };
      }

      const evaluatedGuess = evaluateGuess(guess, state.secretWord);
      state.guesses.push(evaluatedGuess);

      const correctCount = evaluatedGuess.letters.filter((l) => l.status === "correct").length;
      const presentCount = evaluatedGuess.letters.filter((l) => l.status === "present").length;
      await services.events.log(
        `Guess #${state.guesses.length}: ${guess} → ${correctCount} correct, ${presentCount} present`,
      );

      if (isCorrectGuess(guess, state.secretWord)) {
        state.gameOver = true;
        state.won = true;
        state.timerEndedAt = await services.date.now();
        await services.events.playSound("win-fanfare");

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

        await services.events.toast({
          message: `The word was ${state.secretWord}`,
          type: "info",
        });
        await services.events.playSound("lose-sound");

        // No score for loss - only wins appear on leaderboard
        return {
          state,
          complete: true,
          results: [{ playerId: state.players[0].id, outcome: "loss" }],
        };
      }

      if (correctCount > 0 || presentCount > 0) {
        await services.events.playSound("chime");
      } else {
        await services.events.playSound("buzz");
      }

      return { state };
    },
  }),
};
