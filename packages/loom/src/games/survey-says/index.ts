import type { Game } from "../../sdk";
import { Prefabs, z } from "../../sdk";
import { phases } from "./server/phases";
import type { SurveySaysAction, SurveySaysClientState } from "./state";
import { SurveySaysReactState } from "./state";

export type { SurveySaysClientState } from "./state";
export { SurveySaysReactState } from "./state";

export const surveySaysReactGame: Game<
  SurveySaysReactState,
  SurveySaysAction,
  SurveySaysClientState
> = {
  manifest: {
    name: "Survey Says",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "high_score",
    playStyle: "standard",
    description: {
      overview: "Solo trivia game inspired by Family Feud surveys.",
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

Be generous like a real Family Feud judge - accept reasonable variations. "Ghosts" matches "Ghost", "Spider webs" matches "Cobwebs", etc.
If the guess matches one of the answers, return that answer text exactly as it appears in the list. If the guess doesn't match any answer, return null.`,
          schema: z.object({
            matchedAnswer: z.string().nullable(),
          }),
          tier: "fast",
        },
        generateSurveyQuestion: {
          description: "Generate a Family Feud style survey question with 6 ranked answers",
          progressMessage: "Generating your question...",
          prompt: `Generate a Family Feud style survey question.

Your question MUST be directly related to one of these themes: {{topics}}
Do not ignore the themes - pick one and build your question around it.

The question should be something like "Name something you'd find in a..." or "Name something people do when..."

Create 6 answers ranked by popularity:
- #1 should be the most common/obvious answer (30-40 points)
- #2 second most common (20-28 points)
- #3 third (12-18 points)
- #4 fourth (8-12 points)
- #5 fifth (4-8 points)
- #6 sixth (2-6 points)

The total points MUST equal exactly 100.

Make the question fun and family-friendly.

Example questions (use these as inspiration for structure):
{{demonstrations}}`,
          schema: z.object({
            question: z.string(),
            answers: z.array(
              z.object({
                text: z.string(),
                points: z.number(),
              }),
            ),
          }),
          tier: "balanced",
          temperature: 0.9,
          entropy: {
            demonstrations: {
              pool: "question-structures",
              count: 3,
            },
          },
        },
      },
      demonstrations: {
        "question-structures": {
          description:
            "Diverse Family Feud question structures (balanced across phrasing patterns)",
          items: [
            '"Name something you might find in a doctor\'s office"',
            '"Name something people do on their birthday"',
            '"Name something you bring to the beach"',
            '"Name something that might wake you up at night"',
            '"Name a reason someone might be late to work"',
            '"Name a popular pizza topping"',
            '"Name a common New Year\'s resolution"',
            '"What is something people collect?"',
            '"What is a popular breakfast food?"',
            '"What is something you do before going to bed?"',
            '"Tell me something that comes in a dozen"',
            '"Tell me a sport played with a ball"',
            '"Name something you see at an airport"',
            '"Name something found in a school cafeteria"',
            '"Name something in a hotel room"',
          ],
        },
      },
    },
  },

  runtime: {
    phases,
    initialPhase: "guessing",

    setup: async (_services, players) => {
      const state = new SurveySaysReactState();
      state.players = players;
      state.lives = 3;
      state.score = 0;
      state.roundScore = 0;
      return state;
    },

    clientState: (state, _viewerId, _isComplete) => {
      const clientState: SurveySaysClientState = {
        question: state.question,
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

export default surveySaysReactGame;
