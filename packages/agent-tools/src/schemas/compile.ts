import { z } from "zod";

export const compileSchema = z
  .object({})
  .describe("Type-check the game with tsc --noEmit. Call after writing/editing files.");

export const lintSchema = z
  .object({})
  .describe("Lint the game with ESLint. Call before markBuilt.");

export type CompileInput = z.infer<typeof compileSchema>;
export type LintInput = z.infer<typeof lintSchema>;
