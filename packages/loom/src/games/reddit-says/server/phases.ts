import type { PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { Answer, RedditSaysAction, RedditSaysReactState } from "../state";
import { checkSemanticMatch } from "./helpers";

const { phase, action, helper } = createGameFactories<RedditSaysReactState, RedditSaysAction>();

interface SurveyContent {
  question: string;
  answers: Array<{ text: string; points: number }>;
}

function getTomorrowDate(today: string): string {
  const [year, month, day] = today.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + 1));
  return date.toISOString().split("T")[0];
}

export const phases = {
  submitAnswer: phase({
    async getActions(_services, state, _playerId) {
      if (state.hasSubmittedTomorrow) return [];
      return [
        {
          name: "tomorrow_answer",
          label: "Submit your answer",
          input: { value: { type: "text" } },
        },
      ];
    },

    async onEnter(services, state): Promise<PhaseResult<RedditSaysReactState>> {
      const today = await services.date.today();
      const tomorrow = getTomorrowDate(today);
      const survey = await services.content.get<SurveyContent>("survey", tomorrow);

      if (survey) {
        state.tomorrowQuestion = survey.question;
      } else {
        state.hasSubmittedTomorrow = true;
      }

      return { state };
    },

    async onAction(services, state, _playerId, action): Promise<PhaseResult<RedditSaysReactState>> {
      if (action.name !== "tomorrow_answer") {
        throw new Error("Invalid event");
      }

      if (!action.data) return { state };
      const answer = action.data.trim();
      if (!answer) {
        return { state };
      }

      state.hasSubmittedTomorrow = true;

      await services.events.toast({ message: "Answer submitted!", type: "success" });

      return { state, reset: "guessing" };
    },
  }),

  guessing: phase({
    async getActions(_services, state, _playerId) {
      if (state.lives <= 0) return [];
      return [
        action({ name: "guess", label: "Guess an answer", input: { value: { type: "text" } } }),
      ];
    },

    async onEnter(services, state): Promise<PhaseResult<RedditSaysReactState>> {
      const today = await services.date.today();
      const survey = await services.content.require<SurveyContent>("survey", today);

      state.question = survey.question;
      state.answers = survey.answers.map((a) => ({
        text: a.text,
        points: a.points,
        revealed: false,
      }));

      state.timerStartedAt = await services.date.now();

      return { state };
    },

    async onAction(services, state, _playerId, action): Promise<PhaseResult<RedditSaysReactState>> {
      if (action.name !== "guess") {
        throw new Error("Invalid event");
      }

      if (!action.data) return { state };
      const guess = action.data.trim().toLowerCase();
      if (!guess) {
        return { state };
      }

      const alreadyRevealed = state.answers.find(
        (a) => a.revealed && a.text.toLowerCase() === guess,
      );
      if (alreadyRevealed) {
        state.lives -= 1;
        await services.events.toast({ message: "Already guessed!", type: "error" });
        await services.events.animate("lives", "shake");
        return checkGameOver(state);
      }

      const exactMatch = state.answers.find((a) => !a.revealed && a.text.toLowerCase() === guess);
      if (exactMatch) {
        return await handleCorrectGuess(services, state, exactMatch);
      }

      const unrevealed = state.answers.filter((a) => !a.revealed);
      const semanticMatch = await checkSemanticMatch(services, state, guess, unrevealed);
      if (semanticMatch) {
        return await handleCorrectGuess(services, state, semanticMatch);
      }

      state.lives -= 1;
      await services.events.toast({ message: "Not on the board!", type: "error" });
      await services.events.playSound("buzz");
      await services.events.animate("lives", "shake");
      return checkGameOver(state);
    },
  }),
};

const handleCorrectGuess = helper(
  async (services, state, answer: Answer): Promise<PhaseResult<RedditSaysReactState>> => {
    answer.revealed = true;
    state.score += answer.points;
    state.roundScore += answer.points;

    await services.events.toast({ message: `+${answer.points} points!`, type: "success" });
    await services.events.animate("score", "pulse");
    await services.events.playSound("chime");

    const allRevealed = state.answers.every((a) => a.revealed);
    if (allRevealed) {
      state.roundComplete = true;
      if (state.roundScore === 100) {
        await services.events.toast({ message: "PERFECT ROUND!", type: "success" });
      } else {
        await services.events.toast({ message: "Round complete!", type: "success" });
      }
      return {
        state,
        complete: true,
        results: [{ playerId: state.players[0].id, outcome: "win", score: state.score }],
      };
    }

    return { state };
  },
);

function checkGameOver(state: RedditSaysReactState): PhaseResult<RedditSaysReactState> {
  if (state.lives <= 0) {
    for (const answer of state.answers) {
      answer.revealed = true;
    }
    return {
      state,
      complete: true,
      results: [{ playerId: state.players[0].id, outcome: "loss", score: state.score }],
    };
  }
  return { state };
}
