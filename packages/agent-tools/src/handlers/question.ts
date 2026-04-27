import type { AskQuestionsInput } from "../schemas/question";
import type { ToolResult } from "../types";

export async function askQuestions(input: AskQuestionsInput): Promise<ToolResult> {
  return {
    success: true,
    message:
      "Questions displayed to user. END YOUR TURN NOW — do not output any text. The user's answers will arrive as the next message.",
    questionsEvent: {
      type: "questions",
      data: {
        questions: input.questions,
      },
      timestamp: new Date().toISOString(),
    },
  };
}
