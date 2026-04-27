import { createGameFactories } from "../../../sdk";
import type { Answer, RedditSaysAction, RedditSaysReactState } from "../state";

const { helper } = createGameFactories<RedditSaysReactState, RedditSaysAction>();

interface JudgeResult {
  matchedAnswer: string | null;
}

/** Use LLM to fuzzy-match a player's guess against unrevealed survey answers. */
export const checkSemanticMatch = helper(
  async (services, _state, guess: string, unrevealed: Answer[]): Promise<Answer | null> => {
    const result = (await services.llm.call("judgeAnswer", {
      answers: unrevealed.map((a) => a.text).join(", "),
      guess,
    })) as JudgeResult;

    if (result.matchedAnswer) {
      return unrevealed.find((a) => a.text === result.matchedAnswer) ?? null;
    }
    return null;
  },
);
