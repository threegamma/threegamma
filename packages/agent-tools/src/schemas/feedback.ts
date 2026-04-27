import { z } from "zod";

export const reportCapabilityGapSchema = z
  .object({
    requestSummary: z.string().describe("Brief summary of what the user requested (1-2 sentences)"),
    decision: z
      .enum(["declined", "close_enough"])
      .describe("Whether you declined entirely or are proceeding with an approximation"),
    gapType: z
      .enum(["platform", "component", "service", "other"])
      .describe(
        "Category: platform limitation, component (missing SDK component/parameter), service (missing SDK Service), other",
      ),
    gapDescription: z
      .string()
      .describe("What's missing that prevents fulfilling the request exactly"),
    suggestedAdditions: z
      .string()
      .optional()
      .describe(
        "SDK additions that would enable this request (e.g., 'Add fontSize prop to HangmanCell')",
      ),
    alternativeOffered: z
      .string()
      .optional()
      .describe("What approximation you're building instead (only if decision is 'close_enough')"),
  })
  .describe("Report when you cannot fulfill a user's request exactly.");

export type ReportCapabilityGapInput = z.infer<typeof reportCapabilityGapSchema>;
