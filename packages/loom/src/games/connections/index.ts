import type { Game } from "../../sdk";
import { Prefabs, z } from "../../sdk";
import { phases } from "./server/phases";
import type { ConnectionsAction, ConnectionsClientState } from "./state";
import { ConnectionsState, DIFFICULTY_COLORS } from "./state";

export type { ConnectionsClientState } from "./state";
export { ConnectionsState } from "./state";

const puzzleSchema = z.object({
  groups: z.array(
    z.object({
      category: z.string(),
      words: z.array(z.string()).length(4),
      difficulty: z.number().min(0).max(3),
    }),
  ),
});

export type ConnectionsPuzzle = z.infer<typeof puzzleSchema>;

export const connectionsGame: Game<ConnectionsState, ConnectionsAction, ConnectionsClientState> = {
  manifest: {
    name: "Connections",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "standard",
    description: {
      overview: "Find four groups of four words that share a hidden connection.",
      goal: "Identify all four groups without making four mistakes.",
      gameplay: [
        "Select four words you think belong to the same group, then submit.",
        "Correct groups are revealed with their category name.",
        "You lose a life for each incorrect guess — four mistakes and it's over.",
      ],
      end: "The game ends when you find all four groups or run out of lives.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_QUIZ],
    },
    content: {
      puzzle: {
        description:
          "A Connections puzzle with 4 groups of 4 words at varying difficulty levels (0-3)",
        schema: puzzleSchema,
      },
    },
  },

  runtime: {
    phases,
    initialPhase: "playing",

    setup: async (_services, players) => {
      const state = new ConnectionsState();
      state.players = players;
      return state;
    },

    clientState: (state, _viewerId, _isComplete) => {
      const solvedCategories = state.solvedCategories.map((catIndex) => {
        const cat = state.categories[catIndex];
        return {
          name: cat.name,
          words: cat.words,
          difficulty: cat.difficulty,
          color: DIFFICULTY_COLORS[cat.difficulty],
        };
      });

      const board = state.board.map((bw, index) => ({
        index,
        word: bw.word,
      }));

      return {
        solvedCategories,
        board,
        mistakesRemaining: state.mistakesRemaining,
        totalCategories: state.categories.length,
        previousGuessWasOneAway: false,
        timerStartedAt: state.timerStartedAt,
      };
    },

    onResign: async (_services, state, _playerId) => {
      for (let i = 0; i < state.categories.length; i++) {
        if (!state.solvedCategories.includes(i)) {
          state.solvedCategories.push(i);
        }
      }
      state.board = [];
      return {
        state,
        complete: true,
        results: [{ playerId: state.players[0].id, outcome: "quit", score: 0 }],
      };
    },
  },
};

export default connectionsGame;
