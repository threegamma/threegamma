import type { Game } from "../../sdk";
import { Prefabs, z } from "../../sdk";
import { phases } from "./server/phases";
import { type BiggestAHAction, type BiggestAHClientState, BiggestAHState } from "./state";

export type { BiggestAHClientState } from "./state";
export { BiggestAHState } from "./state";

const postSchema = z.object({
  id: z.string(),
  title: z.string(),
  body: z.string(),
});

const postPairSchema = z.object({
  postA: postSchema,
  postB: postSchema,
});

const settingsSchema = z.object({
  contentKey: z.string().optional(),
});

type BiggestAHSettings = z.infer<typeof settingsSchema>;

export const biggestAHGame: Game<
  BiggestAHState,
  BiggestAHAction,
  BiggestAHClientState,
  BiggestAHSettings
> = {
  manifest: {
    name: "AHole Arena",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "none",
    playStyle: "standard",
    showVictoryScreen: false,
    description: {
      overview: "Vote on who's the bigger asshole in AITAH-style posts!",
      goal: "Read two posts and decide who deserves the YTA verdict more.",
      gameplay: [
        "Two posts are shown side by side.",
        "Read both stories and decide who's the bigger AH.",
        "Tap to vote, then see how others voted!",
      ],
      end: "After voting, you'll see the community's verdict.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_QUIZ],
    },
    content: {
      posts: {
        description: "Daily post pair for voting - two AITAH-style posts to compare",
        schema: postPairSchema,
      },
    },
  },

  runtime: {
    phases,
    initialPhase: "voting",
    settings: settingsSchema,

    setup: async (_services, players, settings) => {
      console.log(`[BiggestAH] setup: settings=${JSON.stringify(settings)}`);
      const state = new BiggestAHState();
      state.players = players;
      if (settings?.contentKey) {
        state.contentKey = settings.contentKey;
      }
      console.log(`[BiggestAH] setup: state.contentKey=${state.contentKey}`);
      return state;
    },

    clientState: (state, _viewerId, _isComplete) => {
      const totalVotes = state.tallies
        ? Object.values(state.tallies).reduce((sum, count) => sum + count, 0)
        : 0;

      const clientState: BiggestAHClientState = {
        contentKey: state.contentKey,
        postA: state.postA,
        postB: state.postB,
        hasVoted: state.hasVoted,
        playerVote: state.playerVote,
        tallies: state.tallies,
        totalVotes,
        submittedContentKey: state.submittedContentKey,
      };
      return clientState;
    },

    onResign: async (_services, state, _playerId) => {
      return {
        state,
        complete: true,
        results: [{ playerId: state.players[0].id, outcome: "quit" }],
      };
    },
  },
};

export default biggestAHGame;
