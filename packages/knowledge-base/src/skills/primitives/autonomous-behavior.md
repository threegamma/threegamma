---
slug: autonomous-behavior
name: Autonomous-feeling behavior on a turn-based loop
triggers: [npc, creature simulation, pet behavior, ai critters, lifelike, world feels alive, things happen on their own, ambient simulation, idle sim, observation pet]
relatedSkills: [time-abstraction, long-term-progression]
---

# Autonomous-feeling behavior

Sim, tycoon, and observation-pet games live or die on the illusion that entities have their own lives between player actions. The platform has no continuous loop, so everything "autonomous" is actually computed at tick boundaries. The design question is how to make a handful of deterministic state transitions feel like a world.

## The three levers

1. **What changes between ticks.** Needs drift (hunger, mood, water), relationships evolve (bonding, rivalry), states transition (pregnant → birthed, seed → sprout), resources accrue (cash, eggs, webs spun). Pick a small number — three or four moving axes — and commit.

2. **How changes are computed.** Prefer deterministic rules (if fed < 30, health -1) supplemented by randomness (weighted choice via the random service for mood swings or event triggers). Reserve the llm service for pre-generated flavor text, never real-time behavior selection.

3. **How the player sees changes.** This is where games succeed or fail. Three channels to layer:
   - **Delta report on tick**: a toast, a recap list, a diary entry — "Rosie had a litter. Bean lost 1kg. You earned 40 coins."
   - **Observable world state**: the pig is fatter, the web has a new zig, the tank has a crack. The primary surface changes visibly.
   - **Rare flavor events**: named one-off moments ("Rosie dreamed about apples today") triggered probabilistically from a content pool. These are the moments that make it feel alive.

## Default architecture

- Store per-entity state as a list in match state; advance it in a tick phase (called `nextTick`, `advanceDay`, whatever the time unit is).
- Use the content service for the catalog of entities and their trait definitions, event tables, and flavor text pools.
- Use the llm service **only** to pre-generate a large batch of flavor events at game-setup or tick-boundary transitions, never mid-tap. Cached results are then selected by weighted random in play.
- Emit one `events.matchLog` line per non-trivial change. The recap is built from that log, not recomputed.

## Pitfalls

- **State changes without visible surface change.** If the pig's weight went up by 1kg but the sprite is identical, the player will miss it. Surface every meaningful delta somehow.
- **LLM in the hot path.** Never call the llm service inside a player tap. Batch at setup or tick boundaries.
- **Everything drifts equally.** If every stat decays each tick, nothing stands out. Some changes should be rare and emphasized.
- **No agency handle.** The player needs to feel their inputs mattered this tick. If feed + breed + sell are the only controls and none of them visibly changed the outcome, the sim feels like wallpaper.
- **Cast too big.** Five to fifteen named entities with distinct personas beats fifty interchangeable ones. Lifelike-ness comes from specificity.

## What to spec

For each tick, spell out:

- What advances deterministically (and its rule)
- What advances stochastically (and the odds / source distribution)
- What flavor events are eligible (and their trigger conditions)
- What the recap surface looks like
- What the observable world state change is

The engineer should not be inventing these rules.
