# Pattern Registry

The pattern registry serves two purposes:

1. **Search index**: Each pattern generates a synthetic search chunk that gets embedded into LanceDB alongside SDK source and game code. These chunks are written in the agent's natural search vocabulary to bridge from "how do I do X" queries to the right code and examples.

2. **Coverage matrix**: Each pattern detects whether example games, AGENTS.md sections, and search entries exist for it. Run `npx tsx packages/loom/scripts/coverage-matrix.ts` to see the current state.

Patterns track framework implementation primitives — SDK components, services, input flows, and structural APIs. The question each pattern answers is "does the agent know how to use X from our framework?"

## How the layers work

The agent's retrieval has three layers, each serving a different need:

- **Search entries** (`searchEntry.description`): 1-2 sentence embedding text optimized for vector similarity. The agent never reads these directly — they surface as search results that point to games and APIs. Keep them short and use the same vocabulary the agent would search with.

- **AGENTS.md sections** (`searchEntry.agentsMdSection`): Full documentation with code examples, read by the agent when it needs depth on a specific topic. Organized by concept, not by API. Each section should be a self-contained answer to one "how do I" question.

- **Game examples** (detected by `detect` function): Working game code the agent reads to see patterns in context. The search entry points the agent to relevant games via the "Example games" line.

## Categories

Patterns are organized into five categories that map to how the agent decomposes a user's game request:

- **Components** (`detectors/components.ts`) — Concrete UI primitives exported from `@fifth-door/loom-client`. Things the agent imports and renders: Card, Fan, GameShell, keyboards, TurnIndicator.

- **Interactions** (`detectors/interactions.ts`) — Client-side patterns involving hooks, providers, and 3rd party libraries. Infrastructure for complex client behaviors: drag-and-drop (@dnd-kit), card fly animations (useCardFly), optimistic updates (Zustand), Framer Motion.

- **Input** (`detectors/input.ts`) — How players provide input, spanning client UI to server action handling. The full flow from "player does X" to "server handles X in onAction": text entry, option selection, multi-select, grid cell taps, number input, drag-to-reorder.

- **Services** (`detectors/services.ts`) — Server-side framework services called in phases and setup: LLM, Content, PlayerContent, Words, Topics, Effects, Random, Events, Embedding.

- **Structure** (`detectors/structure.ts`) — Game-level architectural patterns defined by framework APIs: phase stack, multiplayer modes, leaderboards, play style, asset declarations.

## When to add a new pattern

Add a pattern when you add a new SDK capability that the agent needs to discover — a new component, service, input type, or structural pattern. If a user could reasonably ask the agent "how do I do X" and X isn't covered by an existing pattern, it needs one. Don't add patterns for internal implementation details the agent never searches for.

## How to add a new pattern

1. Add a detector to the appropriate file in `detectors/` (components, interactions, input, services, or structure)
2. Include a `searchEntry` with a description that matches how the agent would search for it
3. Set `agentsMdSection` if there's a corresponding AGENTS.md section
4. Run the coverage script to verify detection and see which games cover it

## Design decisions

- **Search descriptions are not documentation.** They're embedding targets. Keep them to 1-2 sentences using the agent's vocabulary. Full docs belong in AGENTS.md.
- **Detection is heuristic.** Detectors use imports, manifest fields, and source regex. They don't need to be perfect — 90% accuracy is fine for coverage reporting.
- **The registry is additive.** When you add a new SDK feature, add a detector. The coverage matrix immediately shows the gap across all three layers.
