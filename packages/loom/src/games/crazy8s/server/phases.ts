import type { PhaseResult } from "../../../sdk";
import {
  createGameFactories,
  getOtherPlayerIds,
  SUIT_SYMBOLS,
  SUITS,
  shuffle,
  transfer,
} from "../../../sdk";
import type { Crazy8sAction, Crazy8sReactState } from "../state";
import { canPlayCard, capitalize, findCard, getNextPlayerClockwise, updateStatus } from "./helpers";

const { phase, action } = createGameFactories<Crazy8sReactState, Crazy8sAction>();

export const phases = {
  /**
   * Main playing phase where players play or draw cards.
   *
   * Demonstrates:
   * - Actions with pre-filled data (play_card with specific targetId)
   * - Conditional action availability (draw only when no playable cards)
   * - Phase navigation with push (selectSuit sub-phase)
   */
  playing: phase({
    /**
     * Returns available card-playing or drawing actions.
     *
     * Two patterns shown:
     * 1. Actions with data pre-filled (play_card): User picks from a list
     * 2. Actions with no data (draw_card): Simple trigger action
     *
     * Wrap each entry in the local `action` helper so each literal is checked
     * against one variant of the discriminated union.
     */
    async getActions(_services, state, playerId) {
      if (playerId !== state.currentPlayer) return [];
      const hand = state.hands.get(playerId) ?? [];
      const playableActions = hand
        .filter((card) => canPlayCard(state, card))
        .map((card) =>
          action({
            name: "play_card",
            label: `Play ${card.rank}${SUIT_SYMBOLS[card.suit]}`,
            data: { targetId: card.id },
          }),
        );
      if (playableActions.length === 0) {
        return [action({ name: "draw_card", label: "Draw a card" })];
      }
      return playableActions;
    },

    async onAction(services, state, playerId, action): Promise<PhaseResult<Crazy8sReactState>> {
      if (action.name === "play_card") {
        if (playerId !== state.currentPlayer) throw new Error("Not your turn");
        const { targetId } = action.data;

        const { hand, card } = findCard(state, playerId, targetId);
        if (!canPlayCard(state, card)) throw new Error("Cannot play this card");

        transfer(hand, state.discardPile, targetId);
        await services.events.animate(card.id, "pulse");
        await services.events.playSound("card-place");
        await services.events.log(`P${playerId} played ${card.rank}${SUIT_SYMBOLS[card.suit]}`);

        if (hand.length === 0) {
          const loserIds = getOtherPlayerIds(state.players, playerId);
          const player = state.players.find((p) => p.id === playerId);
          await services.events.toast({
            message: `${player?.username ?? "Player"} wins!`,
            type: "success",
          });
          await services.events.playSound("win-fanfare");
          return {
            state,
            complete: true,
            results: [
              { playerId, outcome: "win" },
              ...loserIds.map((id) => ({ playerId: id, outcome: "loss" as const })),
            ],
          };
        }

        if (card.rank === "8") {
          state.statusMessage = "Select a suit";
          await services.events.toast({
            message: "Choose a suit!",
            type: "info",
            targetPlayerIds: [playerId],
          });
          // Phase navigation: push child phase onto stack
          // The selectSuit phase will handle suit selection, then pop back here
          // Common mistake: trying to use 'nextPhase' (doesn't exist - use push/pop/reset)
          return { state, push: "selectSuit" };
        }

        state.activeSuit = card.suit;
        state.currentPlayer = getNextPlayerClockwise(state.players, playerId);
        updateStatus(state);
        return { state };
      }

      if (action.name === "draw_card") {
        if (playerId !== state.currentPlayer) throw new Error("Not your turn");

        if (state.drawPile.length === 0) {
          const top = state.discardPile.pop();
          state.drawPile = shuffle([...state.discardPile]);
          state.discardPile = top ? [top] : [];
          if (state.drawPile.length === 0) throw new Error("No cards available to draw");
        }

        const hand = state.hands.get(playerId);
        if (!hand) throw new Error("Player has no hand");

        const card = state.drawPile.pop();
        if (!card) throw new Error("Failed to draw card");

        hand.push(card);
        await services.events.animate(card.id, "pulse");
        await services.events.playSound("card-deal-1-card");

        state.currentPlayer = getNextPlayerClockwise(state.players, playerId);
        updateStatus(state);
        return { state };
      }

      throw new Error("Unknown event");
    },
  }),

  /**
   * Child phase for selecting a suit after playing an 8.
   *
   * Demonstrates:
   * - Child phase pattern (pushed from parent, pops back when done)
   * - Actions with pre-filled scalar data (suit values)
   * - Phase navigation with pop (return to parent)
   */
  selectSuit: phase({
    /**
     * Returns suit selection actions.
     *
     * Pattern: Multiple actions with different data values.
     * Each action has the same name but different data (suit).
     * This creates a "pick one" UI - user selects which suit.
     */
    async getActions(_services, state, playerId) {
      if (playerId !== state.currentPlayer) return [];
      return SUITS.map((suit) =>
        action({
          name: "select_suit",
          label: `${SUIT_SYMBOLS[suit]} ${capitalize(suit)}`,
          data: suit,
        }),
      );
    },

    /**
     * Handles suit selection and returns to parent phase.
     *
     * Phase navigation: pop returns to the parent phase that pushed this one.
     * The playing phase pushed selectSuit, so pop goes back to playing.
     */
    async onAction(services, state, playerId, action): Promise<PhaseResult<Crazy8sReactState>> {
      if (action.name !== "select_suit") throw new Error("Unknown event");
      if (playerId !== state.currentPlayer) throw new Error("Not your turn");

      const selectedSuit = action.data;
      state.activeSuit = selectedSuit;

      const isRedSuit = selectedSuit === "hearts" || selectedSuit === "diamonds";
      await services.events.toast({
        message: `${SUIT_SYMBOLS[selectedSuit]} selected!`,
        type: isRedSuit ? "error" : "info",
      });
      await services.events.log(
        `P${playerId} chose ${SUIT_SYMBOLS[selectedSuit]} ${capitalize(selectedSuit)}`,
      );

      state.currentPlayer = getNextPlayerClockwise(state.players, playerId);
      updateStatus(state);
      // Phase navigation: pop returns to parent phase (playing)
      // After pop, execution continues in the parent where it left off
      return { state, pop: true };
    },
  }),
};
