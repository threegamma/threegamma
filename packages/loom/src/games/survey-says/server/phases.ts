import type { PhaseResult, TopicCategory } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { Answer, SurveySaysAction, SurveySaysReactState } from "../state";
import { checkSemanticMatch } from "./helpers";

const { phase, action, helper } = createGameFactories<SurveySaysReactState, SurveySaysAction>();

interface GeneratedQuestion {
  question: string;
  answers: Array<{ text: string; points: number }>;
}

const FAMILY_FEUD_CATEGORIES: TopicCategory[] = [
  "everyday-life",
  "food",
  "relationships",
  "travel",
  "sports",
  "types-of-things",
  "health",
  "games",
  "arts",
];

export const phases = {
  guessing: phase({
    async getActions(_services, state, _playerId) {
      if (state.lives <= 0) return [];
      return [
        action({ name: "guess", label: "Guess an answer", input: { value: { type: "text" } } }),
      ];
    },

    async onEnter(services, state): Promise<PhaseResult<SurveySaysReactState>> {
      const topics = await services.topics.getRandomTopics(5, {
        diverse: true,
        categories: FAMILY_FEUD_CATEGORIES,
      });

      const generated = (await services.llm.call("generateSurveyQuestion", {
        topics: topics.map((t) => t.label).join(", "),
      })) as GeneratedQuestion;

      state.question = generated.question;
      state.answers = generated.answers.map((a) => ({
        text: a.text,
        points: a.points,
        revealed: false,
      }));

      state.timerStartedAt = await services.date.now();

      return { state };
    },

    async onAction(services, state, _playerId, action): Promise<PhaseResult<SurveySaysReactState>> {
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
  async (services, state, answer: Answer): Promise<PhaseResult<SurveySaysReactState>> => {
    answer.revealed = true;
    state.score += answer.points;
    state.roundScore += answer.points;

    await services.events.animate("score", "pulse");
    await services.events.playSound("chime");

    const allRevealed = state.answers.every((a) => a.revealed);
    if (allRevealed) {
      state.roundComplete = true;
      return {
        state,
        complete: true,
        results: [{ playerId: state.players[0].id, outcome: "win", score: state.score }],
      };
    }

    return { state };
  },
);

function checkGameOver(state: SurveySaysReactState): PhaseResult<SurveySaysReactState> {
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
