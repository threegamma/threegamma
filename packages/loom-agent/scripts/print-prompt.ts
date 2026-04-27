/**
 * Prints the Loom agent system prompt.
 *
 * Usage:
 *   bunx tsx packages/loom-agent/scripts/print-prompt.ts [--remix]
 *
 * Flags:
 *   --remix  Print the remix-mode variant (with placeholder remix context)
 */

import { buildPrompt } from "../src/prompt";

const args = process.argv.slice(2);
const remix = args.includes("--remix");

const prompt = buildPrompt({
  currentDate: new Date().toISOString().split("T")[0],
  remixContext: remix ? { baseGameName: "Example Game" } : undefined,
});

console.log(prompt);
