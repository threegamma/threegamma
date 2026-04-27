import type { Game } from "../../sdk";
import { Prefabs, z } from "../../sdk";
import { phases } from "./server/phases";
import type { BelowDeckFeudAction, BelowDeckFeudClientState } from "./state";
import { BelowDeckFeudState } from "./state";

export type { BelowDeckFeudClientState } from "./state";
export { BelowDeckFeudState } from "./state";

const communityAnswerSchema = z.object({
  answer: z.string(),
  count: z.number(),
});

const dailyPuzzleSchema = z.object({
  question: z.string(),
  answers: z.array(
    z.object({
      text: z.string(),
      points: z.number(),
    }),
  ),
  tomorrowQuestion: z.string(),
});

export const belowDeckFeudGame: Game<
  BelowDeckFeudState,
  BelowDeckFeudAction,
  BelowDeckFeudClientState
> = {
  manifest: {
    name: "Bravo Below Deck Feud",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "daily",
    description: {
      overview:
        "A Family Feud-style survey game where you race to uncover hidden answers about Below Deck and its franchise.",
      goal: "Score as many points as possible by guessing popular survey answers before time runs out.",
      gameplay: [
        "Each round presents a survey question themed around Below Deck.",
        "Type your guess to match hidden answers ranked by popularity.",
        "Higher-ranked answers earn more points (up to 100 for #1).",
        "You have 30 seconds per round and 3 strikes before the round ends.",
      ],
      end: "After guessing, your score is submitted to the daily leaderboard.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_QUIZ],
      images: {
        "yacht-background": {
          description: "Luxury superyacht deck at golden hour sunset for game background",
        },
      },
    },
    content: {
      "daily-puzzle": {
        description:
          "Daily puzzle content with question, answers, and tomorrow's question for contributions",
        schema: dailyPuzzleSchema,
      },
      "community-answers": {
        description: "Community-submitted answers keyed by date",
        schema: z.object({
          answers: z.array(communityAnswerSchema),
        }),
      },
    },
    playerContent: {
      contribution: {
        description: "Tracks which dates a player has contributed to",
        schema: z.object({
          contributedDates: z.array(z.string()),
        }),
      },
    },
    llm: {
      calls: {
        judgeAnswer: {
          description:
            "Judge if a player guess matches any of the Below Deck survey answers (Family Feud rules)",
          progressMessage: "Judging your answer...",
          prompt: `You are a Family Feud judge for a Below Deck-themed game. Determine if the player's guess matches ANY of the expected answers.
Expected answers: {{answers}}
Player's guess: {{guess}}

Rules (Family Feud style):
- Synonyms and paraphrases count as matches
- Specific → category matches count (e.g., "Captain Lee" matches "Captain Lee Rosbach")
- Category → specific does NOT count (e.g., "Captain" does NOT match "Captain Lee")
- Related, broader, adjacent, or loosely associated answers do NOT count
- Below Deck character nicknames and common references should be accepted

Be generous like a real Family Feud judge - accept reasonable variations. "Chief stew" matches "Chief stewardess", "Med" matches "Mediterranean", etc.
If the guess matches one of the answers, return that answer text exactly as it appears in the list. If the guess doesn't match any answer, return null.`,
          schema: z.object({
            matchedAnswer: z.string().nullable(),
          }),
          tier: "fast",
        },
      },
    },
  },

  runtime: {
    phases,
    initialPhase: "playing",

    setup: async (_services, players) => {
      const state = new BelowDeckFeudState();
      state.players = players;
      state.currentRound = 1;
      state.totalScore = 0;
      state.strikes = 0;
      state.roundComplete = false;
      return state;
    },

    clientState: (state, _viewerId, _isComplete) => {
      const unrevealedCount = state.answers.filter((a) => !a.revealed).length;
      const allAnswersRevealed = unrevealedCount === 0 && state.answers.length > 0;

      return {
        currentRound: state.currentRound,
        totalRounds: state.totalRounds,
        question: state.question,
        answers: state.answers.map((a) => ({
          rank: a.rank,
          text: a.revealed ? a.text : "",
          points: a.points,
          revealed: a.revealed,
        })),
        strikes: state.strikes,
        maxStrikes: state.maxStrikes,
        roundComplete: state.roundComplete,
        roundScore: state.roundScore,
        totalScore: state.totalScore,
        timerStartedAt: state.timerStartedAt,
        timerDuration: state.timerDuration,
        gameComplete: state.gameComplete,
        allAnswersRevealed,
        unrevealedCount,
        tomorrowQuestion: state.tomorrowQuestion,
        tomorrowDate: state.tomorrowDate,
        hasContributed: state.hasContributed,
        contributionSubmitted: state.contributionSubmitted,
      } satisfies BelowDeckFeudClientState;
    },

    onResign: async (_services, state, _playerId) => {
      for (const answer of state.answers) {
        answer.revealed = true;
      }
      return {
        state,
        complete: true,
        results: [{ playerId: state.players[0].id, outcome: "quit", score: state.totalScore }],
      };
    },
  },
};

export default belowDeckFeudGame;
