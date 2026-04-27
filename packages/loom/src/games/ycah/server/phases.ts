import type { AvailableAction, PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { YCAHAction, YCAHReactState } from "../state";
import { checkWinner, getNextCzar, refillHand } from "./helpers";

// Round lifecycle: roundStart → playersSubmit → czarJudges → roundResult → roundStart
//
// roundStart is non-interactive — it cleans up the previous round and sets up
// the next one before navigating to playersSubmit. Previous-round submission
// data is discarded here (not in czarJudges) so it stays available for display
// throughout the roundResult phase.
//
// Multi-card submissions use an action with `data: string[]` containing card IDs.
// The client manages the multi-pick selection lifecycle (for pick > 1 prompts)
// and sends the completed selection as a single action.

const { phase, action } = createGameFactories<YCAHReactState, YCAHAction>();

export const phases = {
  /**
   * Non-interactive round setup phase.
   *
   * IMPORTANT: Even non-interactive phases MUST implement getActions.
   * This phase has no player actions, so it returns [].
   *
   * Pattern:
   * - getActions returns [] (no player actions)
   * - onEnter runs setup logic
   * - Immediately navigates via PhaseResult (reset to start new round)
   *
   * This demonstrates that getActions is REQUIRED, not optional.
   */
  roundStart: phase({
    /**
     * Returns no actions - this is a non-interactive setup phase.
     *
     * CRITICAL: getActions is REQUIRED even for non-interactive phases.
     * Return [] to indicate no player actions are available.
     *
     * Common mistake: Omitting getActions thinking it's optional.
     * The Phase interface requires it - even phases with no actions must implement it.
     *
     * @returns Promise<AvailableAction<YCAHAction>[]> - Empty array (no actions)
     */
    async getActions(_services, _state, _playerId): Promise<AvailableAction<YCAHAction>[]> {
      return [];
    },

    /**
     * Sets up the next round and navigates to playersSubmit.
     *
     * Phase navigation: reset clears the phase stack and starts a new phase.
     * Use reset for round transitions or game resets.
     * Difference from push: reset clears the stack, push adds to it.
     */
    async onEnter(_services, state): Promise<PhaseResult<YCAHReactState>> {
      for (const cards of state.submissions.values()) {
        state.discardedWhite.push(...cards);
      }
      state.submissions.clear();
      state.roundWinnerId = null;
      state.ackedPlayers.clear();

      for (const player of state.players) {
        refillHand(state, player.id);
      }

      state.currentCzarId = getNextCzar(state);
      state.currentOrangeCard = state.orangeDeck.pop() ?? null;

      // Phase navigation: reset clears the phase stack and starts fresh
      // Use for round transitions where you want to clear any nested phases
      // Difference: push stacks phases, pop returns to parent, reset clears all
      return { state, reset: "playersSubmit" };
    },
  }),

  playersSubmit: phase({
    async getActions(_services, state, playerId): Promise<AvailableAction<YCAHAction>[]> {
      if (playerId === state.currentCzarId) return [];
      if (state.submissions.has(playerId)) return [];
      const hand = state.hands.get(playerId) ?? [];
      const pickCount = state.currentOrangeCard?.pickCount ?? 1;
      if (pickCount === 1) {
        return hand.map((card) =>
          action({
            name: "submitCards",
            label: `Submit "${card.text}"`,
            data: [card.id],
          }),
        );
      }
      return [
        action({
          name: "submitCards",
          label: `Select ${pickCount} cards to submit`,
          input: {
            cards: {
              type: "select",
              options: hand.map((c) => ({ id: c.id, label: c.text })),
              min: pickCount,
              max: pickCount,
            },
          },
        }),
      ];
    },

    async onEnter(services, state): Promise<PhaseResult<YCAHReactState>> {
      const czar = state.players.find((p) => p.id === state.currentCzarId);
      await services.events.toast({
        message: `${czar?.username ?? "Unknown"} is the Card Czar!`,
        type: "info",
      });
      return { state };
    },

    async onAction(services, state, playerId, action): Promise<PhaseResult<YCAHReactState>> {
      if (action.name !== "submitCards") throw new Error("Unknown event");
      if (playerId === state.currentCzarId) throw new Error("Czar cannot submit");
      if (state.submissions.has(playerId)) throw new Error("Already submitted");

      const hand = state.hands.get(playerId);
      if (!hand) throw new Error("Player has no hand");

      if (!action.data) throw new Error("No cards submitted");
      const cardIds = action.data;
      const pickCount = state.currentOrangeCard?.pickCount ?? 1;
      if (cardIds.length !== pickCount) throw new Error(`Expected ${pickCount} cards`);

      const submitted: typeof hand = [];
      for (const cardId of cardIds) {
        const idx = hand.findIndex((c) => c.id === cardId);
        if (idx === -1) throw new Error("Card not found in hand");
        submitted.push(...hand.splice(idx, 1));
      }

      state.submissions.set(playerId, submitted);
      await services.events.playSound("card-place");

      const nonCzarCount = state.players.filter((p) => p.id !== state.currentCzarId).length;
      if (state.submissions.size >= nonCzarCount) {
        return { state, push: "czarJudges" };
      }

      return { state };
    },
  }),

  czarJudges: phase({
    async getActions(_services, state, playerId): Promise<AvailableAction<YCAHAction>[]> {
      if (playerId !== state.currentCzarId) return [];
      const submitters = [...state.submissions.keys()];
      return submitters.map((_, index) =>
        action({
          name: "selectWinner",
          label: `Pick submission ${index + 1}`,
          data: `sub-${index}`,
        }),
      );
    },

    async onEnter(services, state): Promise<PhaseResult<YCAHReactState>> {
      await services.events.toast({ message: "Time to judge!", type: "info" });
      return { state };
    },

    async onAction(_services, state, playerId, action): Promise<PhaseResult<YCAHReactState>> {
      if (playerId !== state.currentCzarId) throw new Error("Only the czar can judge");
      if (action.name !== "selectWinner") throw new Error("Unknown event");

      const subIndex = parseInt(action.data.replace("sub-", ""), 10);
      const submitters = [...state.submissions.keys()];
      const winningPlayerId = submitters[subIndex];
      if (winningPlayerId === undefined) throw new Error("Invalid submission");

      state.wonOrangeCards.get(winningPlayerId)!.push(state.currentOrangeCard!);
      state.roundWinnerId = winningPlayerId;
      state.ackedPlayers.clear();

      return { state, reset: "roundResult" };
    },
  }),

  roundResult: phase({
    async getActions(_services, state, playerId): Promise<AvailableAction<YCAHAction>[]> {
      if (state.ackedPlayers.has(playerId)) return [];
      return [action({ name: "ack", label: "Continue" })];
    },

    async onEnter(services, state): Promise<PhaseResult<YCAHReactState>> {
      const winner = state.players.find((p) => p.id === state.roundWinnerId);
      await services.events.toast({
        message: `${winner?.username ?? "Player"} wins the round!`,
        type: "success",
      });
      await services.events.playSound("coin-collect");

      // Check for game winner immediately — if someone won, complete the game
      // without waiting for acks. The VictoryScreen overlay handles celebration.
      const gameWinner = checkWinner(state);
      if (gameWinner !== null) {
        return {
          state,
          complete: true,
          results: state.players.map((p) => ({
            playerId: p.id,
            outcome: p.id === gameWinner ? ("win" as const) : ("loss" as const),
            score: state.wonOrangeCards.get(p.id)!.length,
          })),
        };
      }

      return { state };
    },

    async onAction(_services, state, playerId, action): Promise<PhaseResult<YCAHReactState>> {
      if (action.name !== "ack") throw new Error("Unknown event");

      state.ackedPlayers.add(playerId);

      if (state.ackedPlayers.size >= state.players.length) {
        return { state, reset: "roundStart" };
      }

      return { state };
    },
  }),
};
