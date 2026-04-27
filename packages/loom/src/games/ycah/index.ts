import { type Game, Prefabs } from "../../sdk";
import { createOrangeDeck, createWhiteDeck } from "./server/helpers";
import { phases } from "./server/phases";
import type {
  YCAHAction,
  YCAHClientState,
  YCAHPhase,
  YCAHRoundResult,
  YCAHSubmission,
} from "./state";
import { YCAHReactState } from "./state";

export type { YCAHClientState } from "./state";
export { YCAHReactState } from "./state";

export const ycahReactGame: Game<YCAHReactState, YCAHAction, YCAHClientState> = {
  manifest: {
    name: "YCombinator Against Humanity",
    minPlayers: 4,
    maxPlayers: 8,
    leaderboardMode: "competitive",
    playStyle: "standard",
    description: {
      overview: "A party game for horrible founders",
      goal: "Be the first player to win 5 Orange Cards by creating the funniest answer combinations",
      gameplay: [
        "The Card Czar reveals a prompt (Orange Card)",
        "Players submit White Cards to complete the prompt",
        "The Czar picks the funniest answer—that player wins the Orange Card",
      ],
      end: "Game ends when a player collects 5 Orange Cards",
    },
    assets: {
      sets: [Prefabs.SOUNDS_CARD_ACTIONS, Prefabs.SOUNDS_POINTS, Prefabs.SOUNDS_GAME_END],
    },
  },

  runtime: {
    phases,
    initialPhase: "roundStart",

    setup: async (services, players) => {
      const state = new YCAHReactState();
      state.players = players;

      for (const player of players) {
        state.hands.set(player.id, []);
        state.wonOrangeCards.set(player.id, []);
      }

      state.orangeDeck = await services.random.shuffle(createOrangeDeck());
      state.whiteDeck = await services.random.shuffle(createWhiteDeck());

      return state;
    },

    // Per-viewer projection of server state for the React component.
    // Derives `phase` from server state, hides other players' submission
    // content until judging, and includes the viewer's own submission face-up.
    clientState: (state, viewerId, isComplete) => {
      const isCzar = viewerId === state.currentCzarId;
      const hand = state.hands.get(viewerId) ?? [];
      const nonCzarCount = state.players.filter((p) => p.id !== state.currentCzarId).length;
      const allSubmitted = state.submissions.size >= nonCzarCount && state.submissions.size > 0;

      const phase: YCAHPhase =
        state.roundWinnerId !== null ? "result" : allSubmitted ? "judging" : "submitting";

      const players = state.players.map((p) => ({
        playerId: p.id,
        username: p.username,
        score: state.wonOrangeCards.get(p.id)?.length ?? 0,
        isCzar: p.id === state.currentCzarId,
        hasSubmitted: state.submissions.has(p.id),
      }));

      // Submissions use Map insertion order for stable `sub-{idx}` IDs.
      // Not shuffled — a czar watching the avatar bar during submission
      // could correlate who submitted in what order.
      const submissions: YCAHSubmission[] = [];
      if (phase !== "submitting" || isComplete) {
        let idx = 0;
        for (const [, cards] of state.submissions) {
          submissions.push({ id: `sub-${idx}`, cards });
          idx++;
        }
      }

      const czar = state.players.find((p) => p.id === state.currentCzarId);
      const viewerSubmission = state.submissions.get(viewerId) ?? null;

      let roundResult: YCAHRoundResult | null = null;
      if (phase === "result") {
        const winner = state.players.find((p) => p.id === state.roundWinnerId);
        const winningCards = state.submissions.get(state.roundWinnerId!) ?? [];
        roundResult = {
          winnerId: state.roundWinnerId!,
          winnerUsername: winner?.username ?? "Unknown",
          winningCards,
          orangeCard: state.currentOrangeCard!,
          ackedCount: state.ackedPlayers.size,
          totalPlayers: state.players.length,
          hasAcked: state.ackedPlayers.has(viewerId),
        };
      }

      const clientState: YCAHClientState = {
        phase,
        hand,
        players,
        currentOrangeCard: state.currentOrangeCard,
        viewerIsCzar: isCzar,
        czarUsername: czar?.username ?? "Unknown",
        hasSubmitted: state.submissions.has(viewerId),
        viewerSubmission,
        submissionCount: state.submissions.size,
        nonCzarCount,
        submissions,
        pickCount: state.currentOrangeCard?.pickCount ?? 1,
        winningScore: state.winningScore,
        roundResult,
      };

      return clientState;
    },
  },
};
