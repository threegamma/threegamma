# PM Skills

Design-side knowledge loaded on demand by the PM agent. Complement to the engineer-side pattern registry (`packages/loom/src/search/patterns/`) — same codebase, different audience.

Ontology proposal: `.context/skill-ontology-proposal.md`.

## Layout

```
skills/
  AGENTS.md              # this file
  loader.ts              # reads skill files, builds index, resolves loadSkills calls
  archetypes/            # game-shape skills (roguelike run, daily puzzle, tycoon loop, ...)
    <slug>.md
  primitives/            # cross-cutting design primitives (progression, hidden info, ...)
    <slug>.md
```

The directory is the structural axis (archetype vs primitive). Frontmatter carries everything else. Slugs are globally unique across both directories so files can move between layers without rewriting references.

## Skill file shape

```markdown
---
slug: long-term-progression
name: Long-term progression systems
triggers: [skill trees, tech trees, genetics, deck-building, prestige, upgrade systems]
relatedSkills: [resource-economy, difficulty-escalation]
---

# Long-term progression systems

Body describing the design space, decision points, depth variants, pitfalls.
Names platform capabilities by concept (e.g. "the content service", "standard
card primitives") — never shows imports, call signatures, or code examples.
That is the engineer's job, handled via the pattern registry.
```

### Frontmatter fields

| Field | Required | Purpose |
| --- | --- | --- |
| `slug` | yes | Globally unique identifier referenced in `relatedSkills` and the `loadSkills` tool |
| `name` | yes | Human-readable title for the master index |
| `triggers` | yes | Short phrases or mechanic names the PM sees in the index, used to decide whether to load |
| `relatedSkills` | no | List of slugs; cross-links are recommendations, not transitive loads |

## Authoring rules (all skills)

- **Capability-aware, API-blind.** Skills name platform capabilities by concept. No imports, call signatures, component props, or code examples. If the engineer needs API specifics, the pattern registry handles that.
- **Under two minutes to read.** If a skill runs longer, it is probably two skills.
- **Decision space over instance.** Describe what to gate, what to vary, what the tradeoffs are. Do not describe one specific implementation — that is what example games are for.
- **Merge over split.** If two mechanics share the same design questions (skill trees vs tech trees vs genetics all answer "how do you gate, balance, and communicate progression"), they belong in the same skill.
- **Teach decisions, not recipes.** Numeric bounds in decision-space language ("list the 4–6 actions", "decompose into 2–4 state axes") look like framing but are prescriptions. Drop the numbers and let the PM size to the specific game.
- **Include visual design only when mechanic-bound.** If the visual choice changes the mechanic's intelligibility or tension, it belongs here (e.g. how locked vs unlocked progression nodes should read, how a hidden-info reveal is animated). Universal layout/taste rules stay in the system prompt; per-game aesthetic (palette, mood, theme) is the PM's judgment call informed by the user's request.
- **Comprehensive for the domain.** Skills should cover the full suite of possibilities within their area, not react to specific observed requests. A trick-taking skill covers trump management and bidding conventions because that's the design space, regardless of whether users have asked for Bridge yet.

## Archetype skill structure

Archetype skills follow a canonical section order. Every section serves a distinct function; don't merge them or reorder.

### 1. Opening paragraph
Name the experience, not the mechanics. "The user wants a game where..." followed by reference titles the PM will recognize and the core feeling the player is chasing. One paragraph.

### 2. Reshape to the platform
How this archetype maps to the platform's capabilities (turn-based, mobile web, no continuous simulation, no spatial navigation). What the aspirational version looks like (the games the user is probably thinking of) vs what compiles here. Honest about constraints.

### 3. The core experience
What the player should *feel*. The rhythm, the tension model, the satisfaction loop. This section prevents the PM from producing mechanically correct but soulless specs — it names the emotional target that every mechanic should serve.

### 4. The structural decisions
The choices that determine the game's identity within this archetype. These are product decisions, not engineering parameters — "what's the moment-to-moment decision?" not "what's the tick rate?"

Each decision should name the choice, list options with tradeoffs, and explain what it affects downstream. Typically 3–6 decisions per archetype.

### 5. Composition
Which primitive skills this archetype usually composes, and which it sometimes composes. "Almost always: X, Y" and "Often: Z." Guides the PM on which additional skills to load without creating transitive bloat.

### 6. Defaults
Safe assumptions when the user doesn't specify. Solo vs multiplayer, session length, play style (standard vs daily), leaderboard mode. Short bullet list.

### 7. Common over-asks
What users frequently ask for that doesn't fit the platform, and how to reshape it. Keep each redirect concise.

### 8. What to spec
Checklist of what the PM's output must contain for this archetype. This is the contract — if the spec is missing an item from this list, the engineer will guess, and guesses produce bland games. Be specific: not "scoring" but "scoring formula with concrete values."

### 9. Pitfalls (optional)
Common design mistakes specific to this archetype. Include only when there are failure modes the PM would otherwise fall into.

## Loading

The PM sees a compact master index in its system prompt (generated at module load from frontmatter). When a skill is relevant, the PM calls `loadSkills(slugs: string[])` and receives the full body of each requested skill as tool output. No transitive loading — cross-links are recommendations.

## Adding a new skill

1. Decide archetype or primitive. If unsure which layer, the skill probably has a scope problem.
2. Create `<layer>/<slug>.md` with required frontmatter.
3. Write the body. Two minutes to read; capability-aware, API-blind.
4. If it composes existing primitives, reference them via `relatedSkills`.
