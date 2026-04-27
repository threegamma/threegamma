import type { GameState } from "./GameState";

/**
 * Effect execution function - pure state transformation.
 *
 * @typeParam TState - The game state type this effect operates on
 * @param state - Current game state
 * @param context - Additional context (playerId, card info, etc.)
 * @returns New game state after applying effect
 */
export type EffectFn<TState extends GameState = GameState> = (
  state: TState,
  context: Record<string, unknown>,
) => TState;

/**
 * Effect definition - combines execution function with metadata.
 *
 * **When to use effects:**
 * - Card-heavy games with reusable abilities (Dominion, Magic, Slay the Spire)
 * - Multiple cards share the same ability ("+2 cards" on 10+ different cards)
 * - Want data-driven card design (cards reference effect IDs, not inline code)
 *
 * **When to use inline logic instead:**
 * - Effect is unique to one card
 * - Effect is simple (1-2 lines)
 * - Game has few unique cards (<20)
 *
 * **Key principle:** Effects transform state. Phases route based on results.
 * Effects never return phase transitions - they just modify state. The phase
 * that called the effect inspects the resulting state and decides where to go.
 *
 * @typeParam TState - The game state type this effect operates on
 *
 * @example Declaring effects in GameRuntime
 * ```typescript
 * const myGame: Game<DominionState> = {
 *   manifest: { ... },
 *   runtime: {
 *     phases: { ... },
 *     initialPhase: "playing",
 *     setup: (players) => new DominionState(players),
 *     effects: {
 *       drawCards: {
 *         description: "Draw cards from deck",
 *         execute: (state, ctx) => {
 *           const count = ctx.count as number;
 *           const playerId = ctx.playerId as number;
 *           for (let i = 0; i < count; i++) {
 *             const card = state.deck.pop();
 *             if (card) state.hands.get(playerId)!.push(card);
 *           }
 *           return state;
 *         },
 *       },
 *     },
 *   },
 * };
 * ```
 *
 * @example Executing effects in phases
 * ```typescript
 * const { phase } = createGameFactories<DominionState, DominionAction>();
 *
 * const phases = {
 *   playing: phase({
 *     async onAction(services, state, playerId, actionName, targetId) {
 *       const card = findCard(state, targetId);
 *
 *       // Execute the card's effect
 *       if (card.effectId) {
 *         state = services.effects.execute(card.effectId, state, {
 *           playerId,
 *           cardId: card.id,
 *         });
 *       }
 *
 *       // Phase inspects state and routes appropriately
 *       if (state.pendingDiscards.size > 0) {
 *         return { state, push: "opponentsDiscard" };
 *       }
 *
 *       return { state };
 *     },
 *   }),
 * };
 * ```
 */
export interface Effect<TState extends GameState = GameState> {
  /** Human-readable description of what the effect does */
  description?: string;

  /** The effect execution function */
  execute: EffectFn<TState>;
}
