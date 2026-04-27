/**
 * Test the PM agent with a game idea and print its structured output.
 *
 * Usage:
 *   bunx tsx packages/loom-agent/scripts/test-pm.ts "make me a wordle clone"
 *   bunx tsx packages/loom-agent/scripts/test-pm.ts --sonnet "make me a wordle clone"
 *   bunx tsx packages/loom-agent/scripts/test-pm.ts --force-plan "..."  # no clarifying questions (for A/B)
 *   bunx tsx packages/loom-agent/scripts/test-pm.ts  # uses a default prompt with opus
 */

import { MODELS } from "@fifth-door/inference";
import { runPM } from "../src/agents/orchestrated/pm";

const args = process.argv.slice(2);
const useSonnet = args.includes("--sonnet");
const forcePlan = args.includes("--force-plan");
const positionalArgs = args.filter((a) => !a.startsWith("--"));

const defaultPrompt =
  "A pipe-connecting puzzle where you build a path before a timer runs out. Steampunk factory theme, mixed difficulty, score based on speed.";

const userMessage = positionalArgs[0] || defaultPrompt;
const model = useSonnet ? MODELS.CLAUDE_4_6_SONNET : undefined;

console.log("=== PM Agent Test ===");
console.log(`Model: ${model ?? "default (opus)"}`);
console.log(`Force plan: ${forcePlan}`);
console.log(`Input: ${userMessage}\n`);

const start = Date.now();

try {
  const result = await runPM({
    userMessage,
    model,
    forcePlan,
  });

  const elapsed = ((Date.now() - start) / 1000).toFixed(1);
  console.log(`\nCompleted in ${elapsed}s\n`);
  console.log(`Result type: ${result.type}\n`);

  switch (result.type) {
    case "respond": {
      console.log("=== RESPONSE ===\n");
      console.log(result.output.message);
      if (result.output.questions?.length) {
        console.log("\n=== QUESTIONS ===\n");
        for (const q of result.output.questions) {
          console.log(`Q: ${q.question}`);
          if (q.options) {
            for (const opt of q.options) {
              console.log(`  - ${opt.text}${opt.recommended ? " (recommended)" : ""}`);
            }
          }
        }
      }
      break;
    }

    case "plan": {
      const { output } = result;
      console.log("=== SPEC ===\n");
      console.log(output.spec);

      console.log("\n=== DESIGN DECISIONS ===\n");
      for (const dd of output.designDecisions) {
        console.log(`[${dd.category}] ${dd.decision}`);
      }

      console.log("\n=== TASKS ===\n");
      for (const task of output.tasks) {
        console.log(`${task.id}: ${task.title}`);
        console.log(`  Files: ${task.files.join(", ")}`);
        console.log(`  ${task.description}`);
        console.log();
      }

      console.log("=== ASSETS ===\n");
      if (output.assets.images.length > 0) {
        console.log("Images:");
        for (const img of output.assets.images) {
          console.log(`  ${img.slug}: ${img.description}`);
        }
      }
      if (output.assets.soundSets.length > 0) {
        console.log(`Sound sets: ${output.assets.soundSets.join(", ")}`);
      }
      if (output.assets.images.length === 0 && output.assets.soundSets.length === 0) {
        console.log("(none declared)");
      }
      break;
    }

    case "edit": {
      const { output } = result;
      if (output.spec) {
        console.log("=== UPDATED SPEC ===\n");
        console.log(output.spec);
      } else {
        console.log("(no spec update)\n");
      }

      console.log("=== EDIT TASKS ===\n");
      for (const task of output.tasks) {
        console.log(`${task.id}: ${task.title}`);
        console.log(`  Files: ${task.files.join(", ")}`);
        console.log(`  ${task.description}`);
        console.log();
      }
      break;
    }
  }
} catch (err) {
  console.error("\nPM agent failed:", err instanceof Error ? err.message : err);
  process.exit(1);
}
