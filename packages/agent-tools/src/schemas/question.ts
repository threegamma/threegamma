import { QUESTION_OPTION_SCHEMA } from "@fifth-door/schemas";
import { z } from "zod";

export const askQuestionsSchema = z
  .object({
    questions: z
      .array(
        z.object({
          question: z.string().describe("The question text"),
          options: z
            .array(QUESTION_OPTION_SCHEMA)
            .min(2)
            .max(3)
            .describe("2-3 answer options, one can be marked recommended"),
        }),
      )
      .min(1)
      .describe("Array of questions to ask sequentially"),
  })
  .describe(`Use this to ask the user ANY questions that you need input on, do NOT ask them questions in normal conversation.

IMPORTANT: Batch ALL questions into a single askQuestions call. Do NOT make multiple askQuestions calls — gather all questions you need and ask them together.

Questions appear one at a time in chat with multiple-choice options. Mark one option as recommended - this becomes the default if the user doesn't actively choose.

After calling askQuestions, stop and wait for the user's responses. Do not continue until you receive their answers.`);

export type AskQuestionsInput = z.infer<typeof askQuestionsSchema>;
