import type { Game, Player } from "../../sdk";
import { Prefabs } from "../../sdk";
import { phases } from "./server/phases";
import type { BoxerAction, BoxerClientState } from "./state";
import { BoxerState } from "./state";

const game: Game<BoxerState, BoxerAction> = {
  manifest: {
    name: "Punch Out with Jake Paul",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "standard",
    description: {
      overview: "A boxer pops up randomly — punch him before he disappears!",
      goal: "Score as many points as possible in 30 seconds.",
      gameplay: [
        "The boxer appears at random spots — tap to punch!",
        "Faster reactions earn more points.",
        "Build a streak for combo multipliers: 3+ = 1.5x, 5+ = 2x, 10+ = 3x",
        "Miss the boxer or tap the wrong spot and your streak resets!",
      ],
      end: "Game ends when the 30-second timer runs out.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_POINTS, Prefabs.SOUNDS_GAME_END],
      images: {
        boxer: {
          description:
            "Cartoon boxer face with red boxing headgear, cocky smirk, ready to be punched",
        },
        "boxer-hit": {
          description:
            "Same cartoon boxer face looking dazed after being punched, stars around head, swirly eyes",
        },
        "boxing-ring": {
          description:
            "Flat top-down view of a red and blue boxing ring floor with ropes visible at edges",
        },
      },
    },
  },

  runtime: {
    phases,
    initialPhase: "playing",

    async setup(services, players: Player[]) {
      const state = new BoxerState();
      state.players = players;
      const now = await services.date.now();
      state.gameStartedAt = now;
      state.timerStartedAt = now;

      // Spawn first boxer
      const x = 10 + (await services.random.randomInt(0, 80));
      const y = 10 + (await services.random.randomInt(0, 70));
      state.boxer = {
        id: 1,
        x,
        y,
        appearedAt: now + 400,
        durationMs: 1000,
      };
      state.nextBoxerId = 2;

      return state;
    },

    clientState(state, _viewerId, _isComplete) {
      const cs: BoxerClientState = {
        score: state.score,
        hits: state.hits,
        misses: state.misses,
        streak: state.streak,
        bestStreak: state.bestStreak,
        gameStartedAt: state.gameStartedAt,
        timerDurationSeconds: state.timerDurationSeconds,
        boxer: state.boxer,
      };
      return cs;
    },

    async onResign(services, state, playerId) {
      await services.events.playSound("lose-sound");
      return {
        state,
        complete: true,
        results: [{ playerId, outcome: "quit", score: state.score }],
      };
    },
  },
};

export default game;
