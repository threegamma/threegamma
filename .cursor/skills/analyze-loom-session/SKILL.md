---
name: analyze-loom-session
description: >-
  Analyze a Loom agent session to find improvement opportunities in the agent,
  SDK, runtime, tools, and prompts. Use when the user asks to analyze, review,
  or debug a session by ID, or asks about agent performance issues.
---

# Analyze Loom Session

Analyze a Loom game-generation session to identify improvement opportunities across the stack: agent behavior, SDK design, runtime, tooling, and prompts.

## Prerequisites

Requires the `fifth-door-debug` MCP server. Use `env="local"` for local sessions, `env="prod"` for production.

## Workflow

### 1. Pull session overview

```
lookup_session(env, sessionId)
get_session_messages(env, sessionId, compact: true)
```

Scan the compact view for:
- **Time gaps** between messages — long generation blocks signal expensive reasoning
- **Tool errors** — failed edits, compilation failures, action dispatch errors
- **Workaround patterns** — bash/python scripts used for what tools should handle
- **Repeated tool calls** — same tool called many times suggests flailing
- **Multi-cycle fixes** — compile→fix→compile→fix loops for predictable errors

### 2. Drill into problem areas

Use `get_session_messages` with `messageIds` for full content of flagged messages. Evaluate:

- **Reasoning quality**: Is the agent methodical (hypothesis → test → conclude) or circular (revisiting the same ideas)?
- **Tool usage**: Did tools fail due to agent error or a gap in the tool itself?
- **SDK understanding**: Did the agent misuse phases, actions, state, clientState, or services?
- **Missing signals**: Did the runtime or tools silently accept invalid input where an error would have caught the problem earlier?
- **Observability gaps**: Was the agent debugging something it fundamentally can't see (e.g., client-side rendering, animation timing)?

When the issue may trace back to the spec, evaluate:
- **Spec quality**: Does the spec accurately capture the user's intent? Missing mechanics, incorrect rules, or over-specified constraints?
- **Spec fidelity**: Did the agent implement every behavioral assertion, or did it drift, skip, or simplify?

### 3. Pull game code if relevant

```
get_game_code(env, sessionId)
```

Read the generated code to assess quality and spot SDK patterns that caused friction.

### 4. Classify and recommend

For each finding:
1. **What went wrong** — concrete description
2. **Cost** — time and tokens wasted (estimate from timestamps)
3. **Root cause** — agent error, spec generation gap, spec interpretation gap, SDK gap, tooling gap, runtime behavior, or missing docs
4. **Recurrence risk** — one-off or likely to happen in other sessions?

### 5. Apply the improvement hierarchy

Rank every recommendation by fix level — always prefer higher levels:

| Level | Fix type | When to use |
|-------|----------|-------------|
| 1 | **Runtime automation** | Eliminate the concern entirely so neither agent nor game author thinks about it |
| 2 | **SDK additions / API design** | New utilities, types, hooks, or structural changes that make the right thing easy and the wrong thing hard |
| 3 | **Examples** | Show the correct pattern in golden games the agent discovers via search |
| 4 | **Search index entries** | Contextual guidance surfaced only when relevant queries match |
| 5 | **Spec-generation, Prompts & AGENTS.md** | Always-present documentation and behavioral instructions |

A level-1 fix that prevents a class of errors is always worth more than a level-5 fix that explains how to avoid one. SDK additions (level 2) are a legitimate and often underused lever — don't shy away from them when they're the right solution.

When a spec-related issue is found, distinguish between:
- **Spec-generation fix** — the spec prompt/model should produce different output (e.g., missing a game mechanic, under-specified edge cases, over or under prescriptive guidance)
- **Spec-interpretation fix** — the implementation agent should better follow the spec (e.g., agent skips assertions, skipped spec'd features, misreads spec structure, ignored key game design specifications)

## Key codebase areas

| Area | Path | What to check |
|------|------|---------------|
| Spec generation | `packages/loom-agent/src/spec-generation.ts` | Spec prompt, model, output format |
| Agent tools | `packages/loom-agent/src/tooling/` | Tool schemas, handlers, diff application |
| Agent prompt | `packages/loom-agent/src/prompt.ts` | System prompt, behavioral instructions |
| SDK types | `packages/loom/src/sdk/core/` | Phase, Game, GameState, services |
| Runtime | `packages/loom/src/runtime/Room.ts` | Phase stack, action dispatch, state mgmt |
| SDK patterns | `packages/loom/src/sdk/AGENTS.md` | Patterns doc the agent discovers via search |
| Search/retrieval | `packages/loom/src/search/` | Binds agent search queries to SDK and games |
| Client library | `packages/loom-client/` | React hooks, GameShell, UI components |
| Example games | `packages/loom/src/games/` | Golden examples the agent learns from |

## Output format

1. **Session summary** — what was built, how long, outcome
2. **Findings** — each issue with: what happened, cost, root cause, recurrence risk
3. **Recommendations** — prioritized table with fix level, area, and concrete change

Focus on actionable findings with systemic fixes. Skip issues that are clearly one-off model randomness with no structural remedy.
