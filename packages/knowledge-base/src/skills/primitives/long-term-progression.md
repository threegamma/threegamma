---
slug: long-term-progression
name: Long-term progression systems
triggers: [skill tree, tech tree, upgrade path, prestige, deck-building, genetics, breeding, unlock, research, tier, collection, ascension, meta-progression]
relatedSkills: [resource-economy, autonomous-behavior]
---

# Long-term progression

Skill trees, tech trees, genetics, deck-building, prestige loops, and upgrade paths all answer the same design questions with different surface vocabulary. Treat them as one design space.

## The five decisions

1. **Progression axis.** What does the player accumulate? Discrete nodes (skills, techs), cards (deck composition), trait combinations (breeding), levels (tiered upgrades), meta-multipliers (prestige layers). The axis dictates everything downstream.

2. **Gating mechanism.** How does a new item unlock?
   - **Currency** — earn, spend. Most common. Pairs with `resource-economy`.
   - **Prerequisite** — A unlocks B. Linear chains or trees.
   - **Stochastic** — breed, draw, roll. Pairs with randomness.
   - **Skill check** — complete a challenge. Gated by play, not by spend.
   - **Time / session count** — rare; usually a weaker choice.

3. **Permanence scope.**
   - **Within session** — deckbuilders during one run; resets on new run.
   - **Persistent across sessions** — standard sim / tycoon / RPG growth. Needs the playerContent service.
   - **Prestige / rebirth** — soft-reset with a permanent multiplier. Adds a meta-loop on top.

4. **Visibility.** How much of the space does the player see before they've earned it? Fully revealed (tech tree with greyed-out nodes), teased (silhouettes, hints), fully hidden (discover-on-unlock). Revealed keeps players planning; hidden keeps them surprised. Mix requires care.

5. **Balance curve.** What keeps the game from trivializing as progression accumulates? Soft caps, rising costs, enemy scaling, run resets, or explicit prestige loops. If you don't answer this, the game falls apart in the late session.

## How the variants specialize

- **Skill / tech trees** — discrete nodes, currency + prerequisite gating, fully revealed or teased, persistent.
- **Deck-building** — cards as nodes, earn-or-choose gating, within-session (usually), curation (remove/replace) matters as much as acquisition.
- **Genetics / breeding** — trait combinations as nodes, stochastic gating, partially hidden (inheritance rules may be discoverable), persistent, hot coupling with `autonomous-behavior`.
- **Upgrade paths** — simple tiered improvements, currency gating, revealed, persistent. The "vanilla" shape.
- **Prestige** — a meta-layer over any of the above that resets the base layer for a permanent multiplier.

Use whichever vocabulary the user uses. Don't rename "genetics" to "progression tree" in the spec.

## What to spec

- The axis (what accumulates)
- The gating rule for each kind of unlock
- Where the definitions live (usually the content service: node list, cost table, prerequisite graph)
- Where the player's state lives (playerContent if persistent, match state if within-session)
- The balance curve — concrete numbers or a clear formula, not "it gets harder"
- The surface shape (tree, deck list, pedigree, stat sheet) — this is a mechanic choice, since it determines what the player can see at once and plan around
- The unlock moment — what the player sees and hears when a node becomes available. Silent unlocks waste the payoff of the whole system
- The reset boundary (if any)

## Pitfalls

- **Over-branching.** A tree with 40 nodes and no forced choices isn't a tree, it's a shopping list. Force real tradeoffs — branches that can't all be taken.
- **Under-branching.** Single-path "progression" is just a level. Call it that.
- **Invisible caps.** Numbers keep going up forever and trivialize combat / tension. Spec the ceiling.
- **Forgetting the reset.** If the game is persistent, what does a returning player do after they've maxed everything? Either extend (new content), prestige, or design knowingly as a short-finite progression.
- **Splitting what shares a design.** Two progression systems in one game share the same content service shape, the same gating language, the same UI metaphor. Don't invent two different spec vocabularies for them.
