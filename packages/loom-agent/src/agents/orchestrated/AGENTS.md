# Orchestrated Agent

PM + Engineer pipeline for game generation. The PM is user-facing and designs the game; the engineer implements it.

## Design Boundary

The PM owns **what** the game is. The engineer owns **how** it's built.

**PM responsibilities:**

- User-facing conversation (clarifying questions, acknowledgments)
- Game design: mechanics, rules, scoring, UX behavior, layout
- Behavioral spec + design decisions (no TypeScript types or API signatures)
- Asset identification (slugs, descriptions, sound sets)
- Task decomposition referencing SDK concepts by name (e.g., "use ContentService", "use AvatarBar with active turn indicator")
- UI design taste: canvas layout, visual hierarchy, information placement

**Engineer responsibilities:**

- Implementation only — no game design decisions
- SDK API discovery via `search`, `readFile`, `grep`
- Finding relevant reference games through the search index
- Type signatures, interface contracts, exact method calls
- Compilation and lint error resolution

**Key principle:** The PM references platform capabilities by concept ("use the random service to shuffle tiles"), the engineer discovers exact APIs (`services.random.shuffle()`). The PM names components and services it's aware of as a designer; the engineer looks up how to call them.

## Knowledge Layering

Design knowledge lives in one of three places based on scope:

- **Universal design principles** — `pm-prompt.ts`, `# Design Principles`. Cross-genre, cross-platform truths (extrapolate aggressively, identify core tension, spec escalation).
- **Platform-shaped patterns** — `pm-prompt.ts`, `# Design Patterns`. How to use this platform's phases, services, interactions, and layout.
- **Game-shaped skills** — `skills/`. Decision spaces for a specific game archetype (idle sim, roguelike run) or a cross-cutting design primitive (hidden info, progression). Loaded on demand.

When adding design guidance, ask which layer it belongs to. Misplacement is the main drift risk as the system grows.

## Watch Items

- **Skills trade breadth for depth.** Loading a skill pulls the model's attention toward that skill's decision space and away from broader directives in the system prompt. Early A/B samples showed branches with loaded skills producing more on-skill depth but fewer unique design departures (unexpected core tensions, novel framings). N=1 — re-evaluate as the skill library grows and we can run multiple samples per side.

## Architecture

`OrchestratedAgent` (`agent.ts`) is thin dispatch:

1. Runs PM agent with conversation history + existing spec (if any)
2. PM calls one of three tools: `respond`, `submitPlan`, `submitEdit`
3. If PM responded — emits message/questions to user, turn ends
4. If PM submitted plan or edit — orchestrator writes `assets.ts`, kicks off asset generation, then runs engineer (skipped if edit has no tasks)

### PM Agent (`pm.ts`, `pm-prompt.ts`)

Single LLM call. Receives all user messages and optional existing spec. Tools:

- **respond** — talk to user, ask clarifying questions
- **submitPlan** — spec + design decisions + tasks + assets (new game)
- **submitEdit** — targeted tasks + optional spec/asset update (existing game)

The PM prompt contains platform knowledge (services catalog, prefab catalog, interaction patterns, content strategy, layout principles, UI taste). The PM prescribes behavior, and the engineer finds matching implementation patterns.

### Engineer Agent (`engineer-prompt.ts`)

`AiAgent` with a custom system prompt and reduced tool set. Two modes:

- **Build mode** — PM's spec as system context via `session.spec`, tasks inlined in prompt
- **Edit mode** — targeted tasks, modifies existing code

The engineer has `search` for SDK patterns and reference game discovery, plus `readFile`/`grep` for exact type lookups. Reference games are found through search, not enumerated in the prompt.

### Asset Flow

The PM owns asset identity (slugs, descriptions, visual direction). The orchestrator manages the `game/assets.ts` file on the sandbox and runs image generation.

**Initial build** (`submitPlan`):
1. PM declares assets in `submitPlan.assets`
2. Orchestrator writes `game/assets.ts` to sandbox (exports `IMAGES` and `SOUND_SETS`)
3. Orchestrator calls `generateAssetSet` in background
4. Engineer imports `IMAGES` into `manifest.assets.images` and uses slugs with `useAsset()`

**Edit with asset changes** (`submitEdit` with `assets`):
1. PM sends an asset patch (add/remove/update) in `submitEdit.assets`
2. Orchestrator applies patch to existing `assets.ts`, generates new/updated images
3. If tasks present — engineer runs in parallel with generation; if no tasks — generation awaited, no engineer dispatched

## Test PM standalone

```bash
bunx tsx packages/loom-agent/scripts/test-pm.ts "your game idea"
bunx tsx packages/loom-agent/scripts/test-pm.ts --sonnet "your game idea"
```

## TODO

- **QA agent** — Third agent that playtests after build/edit, reports findings. Findings loop back as fix tasks to engineer. Separates building from validation.
- **Automatic error capture** — Capture runtime errors from studio/renderer and attach to session context. Lets the system self-heal crashes without requiring user to describe the error.
- **PM streaming** — Convert PM from single tool-call completion to streaming responses. Currently blocks until full response is ready; streaming would let the user see the PM "thinking" and get faster time-to-first-token for `respond` calls.
- **Delta spec updates** — Instead of full spec rewrite on edits, produce diffs. Reduces latency for small behavioral changes. Current full-rewrite approach is fine for now.
- **Spec on sandbox filesystem** — Write spec to sandbox as a file instead of in-memory/DB. Enables engineer to `readFile` it, natural versioning via diff.
- **PM owns all user-facing text** — Currently `startBuilding` (acknowledgment) and `markBuilt` (userSummary) produce user-visible messages from the engineer. These should come from the PM instead: add an `acknowledgment` field to `submitPlan`/`submitEdit`, emit it from the orchestrator before starting the engineer, and use a canned completion message. Engineer should never produce user-facing text.
