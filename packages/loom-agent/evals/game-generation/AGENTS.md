# Game Generation Eval

End-to-end eval for the game generation pipeline. Runs the agent on a dataset of game prompts, then scores output via completion gates, faithfulness (test-play agent), and design (vision judge).

## Running

From repo root:

```
bun packages/loom-agent/evals/game-generation/eval.ts
```

Env filters: `EVAL_GAME`, `EVAL_TRACK`, `EVAL_COMPLEXITY`, `EVAL_CONCURRENCY`, `EVAL_MODEL`, `EVAL_EFFORT`, `EVAL_DISABLE_THINKING`, `EVAL_AGENT`, `EVAL_DENO_PORT`, `EVAL_EXPERIMENT_NAME`, `EVAL_UPDATE`. See `eval.ts` docblock for details.

## Structure

- `eval.ts` — Braintrust entry point. Orchestrates generation → faithfulness → design.
- `harness.ts` — Runs the generation agent in a sandbox, collects usage/turns/tool-failures/images.
- `scorers.ts` — Gate scores (generation_complete, spec_generated, compile_clean, lint_clean), faithfulness/design aggregators, `logEfficiencyMetrics` for Braintrust span metrics.
- `dataset.ts` — Eval tasks with metadata (track, complexity, player count).
- `faithfulness/` — Post-generation test-play agent. Extracts scenarios from spec, runs each in a browser with Playwright, judges pass/fail per step.
- `design/` — Vision-based rubric scorer. Reads screenshots from the core scenario only.
- `design-test.ts`, `faithfulness-test.ts`, `faithfulness-debug.ts` — Standalone scripts for iterating on scorers against a pre-generated game.

## Metrics — what to trust

Braintrust's native aggregate metrics (`prompt_tokens`, `completion_tokens`, `estimated_cost`, `duration`, `llm_duration`, `llm_calls`, `tool_calls`) **sum across all spans including faithfulness and design scoring**. They are contaminated with scoring overhead, which is 5–10× the cost of generation itself.

**Always use the explicit metrics for generation-only analysis:**

| Native (contaminated) | Generation-only (source of truth) |
|---|---|
| `prompt_tokens` | `generation_prompt_tokens` |
| `completion_tokens` | `generation_completion_tokens` |
| `estimated_cost` | `generation_cost_usd` |
| `duration` | `generation_duration` |
| `llm_calls` | `generation_llm_calls` |
| `tool_calls` | `generation_tool_calls` |
| `tool_errors` | `generation_tool_errors` |
| — | `generation_cache_read_tokens`, `generation_cache_write_tokens`, `generation_reasoning_tokens` |

Faithfulness overhead is decomposed separately:
- `faithfulness_prompt_tokens`, `faithfulness_completion_tokens`, `faithfulness_cost_usd`

### Why native metrics are contaminated

Faithfulness and design spans are marked `type: "score"` with `spanAttributes.purpose = "scorer"` per Braintrust convention, but:

1. `purpose: "scorer"` does **not** cascade to nested LLM spans. The `generateText`/`doGenerate` spans inside faithfulness still count toward native aggregates.
2. The AI SDK emits both `generateText` and `doGenerate` spans for the same call, which Braintrust sums — inflating tokens roughly 2×.
3. Native `duration` reports the root task span's wall-clock, which includes children regardless of child span type.

Getting native metrics 100% clean would require per-LLM-span marking inside the scorers. The explicit `generation_*` metrics are the cheaper path and the one this eval standardizes on.

## Survivorship bias in averages

Failed generations skip faithfulness and design scoring, which deflates their avg cost/duration/tokens. When reporting aggregates, pair them with `scores.generation_complete` rate or filter to successful runs only.

## Faithfulness cost

Faithfulness scoring currently dominates eval cost ($20–30 vs $1–3 for generation per run). See FIF-1192 for design alternatives before running this eval online.
