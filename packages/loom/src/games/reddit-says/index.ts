import type { Game } from "../../sdk";
import { Prefabs, z } from "../../sdk";
import { phases } from "./server/phases";
import { type RedditSaysAction, type RedditSaysClientState, RedditSaysReactState } from "./state";

export type { RedditSaysClientState } from "./state";
export { RedditSaysReactState } from "./state";

const surveyContentSchema = z.object({
  question: z.string(),
  answers: z.array(
    z.object({
      text: z.string(),
      points: z.number(),
    }),
  ),
});

export const redditSaysReactGame: Game<
  RedditSaysReactState,
  RedditSaysAction,
  RedditSaysClientState
> = {
  manifest: {
    name: "Reddit Says",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "daily",
    description: {
      overview: "Daily survey game inspired by Family Feud - same question for everyone!",
      goal: "Score as many points as possible by guessing popular survey answers.",
      gameplay: [
        "Type your guess for one of the hidden survey answers.",
        "If correct, the answer reveals and you earn its point value.",
        "Miss three times and the game is over.",
      ],
      end: "The game ends when you reveal all answers or lose all three lives.",
    },
    assets: {
      sets: [Prefabs.SOUNDS_QUIZ],
    },
    content: {
      survey: {
        description: "Daily survey question with 6 ranked answers totaling 100 points",
        schema: surveyContentSchema,
      },
    },
    llm: {
      calls: {
        judgeAnswer: {
          description:
            "Judge if a player guess matches any of the survey answers (Family Feud rules)",
          progressMessage: "Judging your answer...",
          prompt: `You are a Family Feud judge. Determine if the player's guess matches ANY of the expected answers.

Expected answers: {{answers}}
Player's guess: {{guess}}

Rules (Family Feud style):
- Synonyms and paraphrases count as matches
- Specific → category matches count (e.g., "poodle" matches "dog")
- Category → specific does NOT count (e.g., "dog" does NOT match "poodle")
- Related, broader, adjacent, or loosely associated answers do NOT count

Be generous like a real Family Feud judge - accept reasonable variations.
"Ghosts" matches "Ghost", "Spider webs" matches "Cobwebs", etc.

If the guess matches one of the answers, return that answer text exactly as it appears in the list.
If the guess doesn't match any answer, return null.`,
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
    initialPhase: "submitAnswer",

    setup: async (_services, players) => {
      const state = new RedditSaysReactState();
      state.players = players;
      state.lives = 3;
      state.score = 0;
      state.roundScore = 0;
      return state;
    },

    clientState: (state, _viewerId, _isComplete) => {
      const phase =
        state.hasSubmittedTomorrow || !state.tomorrowQuestion ? "guessing" : "submitAnswer";
      const clientState: RedditSaysClientState = {
        phase,
        question: state.question,
        tomorrowQuestion: state.tomorrowQuestion,
        hasSubmittedTomorrow: state.hasSubmittedTomorrow,
        answers: state.answers.map((a, i) => ({
          position: i + 1,
          text: a.revealed ? a.text : "",
          points: a.revealed ? a.points : 0,
          revealed: a.revealed,
        })),
        score: state.score,
        lives: state.lives,
        timerStartedAt: state.timerStartedAt,
        roundComplete: state.roundComplete,
        isPerfectRound: state.roundComplete && state.roundScore === 100,
      };
      return clientState;
    },

    onResign: async (_services, state, _playerId) => {
      for (const answer of state.answers) {
        answer.revealed = true;
      }
      return {
        state,
        complete: true,
        results: [{ playerId: state.players[0].id, outcome: "quit", score: state.score }],
      };
    },
  },
};

export default redditSaysReactGame;
