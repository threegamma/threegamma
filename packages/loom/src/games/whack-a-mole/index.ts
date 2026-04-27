import type { Game, Player } from "../../sdk";
import { Prefabs } from "../../sdk";
import { phases } from "./server/phases";
import type { WhackAMoleAction, WhackAMoleClientState } from "./state";
import { WhackAMoleState } from "./state";

export type { WhackAMoleClientState } from "./state";
export { WhackAMoleState } from "./state";

export const whackAMoleReactGame: Game<WhackAMoleState, WhackAMoleAction> = {
  manifest: {
    name: "Whack-a-Mole",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "standard",
    description: {
      overview: "Moles pop up from holes — whack them before they disappear!",
      goal: "Score as many points as possible in 45 seconds.",
      gameplay: [
        "Moles pop up in holes — tap them to whack!",
        "Start with one mole, but more appear as time goes on!",
        "Build a streak for bonus points: 3+ = x2, 5+ = x3.",
        "Moles get faster and more numerous — keep up!",
      ],
      end: "Game ends when the 45-second timer runs out.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_POINTS, Prefabs.SOUNDS_GAME_END],
      images: {
        mole: { description: "Cute cartoon mole popping out of a hole" },
        "mole-whacked": { description: "Dazed mole with stars, just got bonked" },
        "dirt-hole": { description: "Cartoon dirt mound with a dark hole opening" },
      },
    },
  },

  runtime: {
    phases,
    initialPhase: "playing",

    async setup(services, players: Player[]) {
      const state = new WhackAMoleState();
      state.players = players;
      const now = await services.date.now();
      state.gameStartedAt = now;
      const firstHole = await services.random.randomInt(0, 8);
      state.moles = [{ id: 1, hole: firstHole, appearedAt: now + 500, durationMs: 1300 }];
      state.nextMoleId = 2;
      return state;
    },

    clientState(state, _viewerId, _isComplete) {
      const cs: WhackAMoleClientState = {
        score: state.score,
        misses: state.misses,
        whacks: state.whacks,
        streak: state.streak,
        gameStartedAt: state.gameStartedAt,
        timerDurationSeconds: state.timerDurationSeconds,
        moles: state.moles,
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

export default whackAMoleReactGame;
