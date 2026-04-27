---
slug: roguelike-run
name: Roguelike run
triggers: [roguelike, roguelite, dungeon crawler, dungeon run, procedural dungeon, floor-based, extraction, loot run, permadeath, run-based, deck-building run]
relatedSkills: [resource-economy, difficulty-escalation, hidden-information, long-term-progression]
---

# Roguelike run

The user wants "one more run." A game where the player pushes into unknown territory, accumulates power and risk with every step, and eventually either triumphs or dies trying. Spelunky, Slay the Spire, FTL, Into the Breach, extraction shooters. The surface varies — crawling a dungeon, ascending a spire, surviving a voyage, extracting loot — but the structural loop is always the same: venture, accumulate, risk, resolve.

## Reshape to the platform

The aspirational version is often real-time — Hades, Binding of Isaac, Dead Cells. The reshape:

- **Encounters are discrete, not continuous.** Each room, floor, or node is a turn boundary. Combat, if present, is turn-based or auto-resolved with player choices at decision points.
- **Movement through the run is node selection, not spatial traversal.** A branching path map, a floor counter, or a bounded grid — pick one. Don't simulate movement between encounters.
- **"Loot" is structured data, not physics objects.** Items, cards, relics, upgrades — define the catalog in the content service and draw from it. The player sees and picks; nothing drops on the ground.
- **Permadeath is session-scoped.** One run = one match. Death ends the match. No save-and-resume mid-run unless the game explicitly uses the playerContent service for persistence.

## The core experience

The feeling is *controlled recklessness*. The player is always choosing between safety and ambition — take the easier path or the one with better loot behind a harder fight. Push one more floor or extract now with what you've got. Play the safe word or gamble on a longer one.

A good roguelike run has three emotional phases: **exploration** (early game — discovering what's available, building a plan), **momentum** (mid game — the build comes together, the player feels powerful), and **fragility** (late game — power is high but so are stakes, one mistake can end it). If the game is flat across all three, it's missing the arc.

The satisfaction comes from two sources simultaneously: *this run* (how far did I get, what build did I find) and *across runs* (I learned that combo is strong, I know to avoid that enemy type now). Even without mechanical meta-progression, the player gets better at the game's decision space.

## The structural decisions

1. **Run shape.** How does the player advance?
   - **Linear floor sequence** — Floor 1, 2, 3… N. Simplest. Spelldungeon, classic roguelikes.
   - **Branching path map** — Player chooses between 2–3 nodes at each step. Slay the Spire. Adds strategic routing but requires more content per depth level.
   - **Grid exploration** — Player moves through a spatial grid revealing rooms. More complex; pairs with `hidden-information` for fog-of-war.
   - **Fixed-length extraction** — The run has a known endpoint (the exit). Tension comes from how deep you go before turning back. Pairs with a resource budget (oxygen, time, health).

2. **Encounter type.** What happens at each node?
   - **Combat** — turn-based or auto-resolved. The most common.
   - **Event / choice** — a narrative fork with stat-gated options. FTL-style.
   - **Puzzle / challenge** — a word puzzle, a logic gate, a timed task.
   - **Shop / rest** — resource-spending or recovery nodes interspersed with threat nodes.
   - Most runs mix these. Define which types exist and their frequency in the node pool.

3. **Power accumulation.** How does the player get stronger within a run?
   - **Loot drops** — items with stats, affixes, or abilities. Catalog in the content service.
   - **Deck-building** — add/remove/upgrade cards between encounters. Within-session progression per `long-term-progression`.
   - **Stat upgrades** — allocate points or choose perks at level-up.
   - **Relics / passives** — persistent modifiers that change the rules for the rest of the run.
   - Pick one primary axis and at most one secondary. Two interacting power systems is rich; three is unmanageable in a single-session game.

4. **The build-defining decision.** The choice that makes this run feel different from the last one. Which relic to take, which card to draft, which stat to invest in, which path to route through. This is the replayability engine — if every run plays the same, the roguelike loop fails.

5. **What ends the run.** Death, extraction, or boss defeat. Spell it out — including what the player keeps (score, unlocks) and what resets.

## Composition

Almost always:
- `difficulty-escalation` — the run must get harder. Floor scaling, enemy stat inflation, new enemy types, tighter resources.
- `resource-economy` — currency for shops, health as a depletable budget, ammo/mana/energy as action constraints.

Often:
- `hidden-information` — fog-of-war maps, unrevealed item properties, unknown enemy abilities.
- `long-term-progression` — meta-progression across runs (unlocking new starting items, persistent upgrades). Only if the user wants it; many roguelikes are pure single-run.

## Defaults

- **Solo.** Push back on multiplayer unless the user has a clear vision for what the second player does.
- **Single session, no persistence.** One run = one match. Meta-progression adds complexity — default to without it.
- **Standard play style.** Daily-seeded variants (everyone gets the same map seed) are a good addition but not the default.
- **High-score leaderboard.** Score by depth reached, loot value extracted, enemies defeated, or a composite. Always have a score.

## Common over-asks

- **"Real-time combat."** Reshape to turn-based or auto-battler with player choices at decision points (equipment, skills, targeting). Combat ticks automatically; the player manages gear between fights.
- **"Hundreds of items."** Cap the content catalog at what's authorable. 20–40 distinct items with clear mechanical identities beats 200 with marginal variation.
- **"Open world exploration."** Reshape to a branching path map or a bounded grid. Infinite procedural space doesn't compile to a single-session game.
- **"Multiplayer co-op dungeon."** Design as sequential turns with shared state (shared health pool, take-turns-choosing-cards). Don't try to simulate simultaneous action.
- **"Save and continue later."** Use the playerContent service to persist run state. Flag the complexity — serializing mid-run state is significantly harder than a clean single-session loop.

## What to spec

- The run shape (linear, branching, grid, extraction) and target depth (how many floors/nodes)
- The encounter types and their frequency ratio (e.g., 3 combats : 1 event : 1 shop per tier)
- The moment-to-moment decision: what does the player choose each turn within an encounter
- The power accumulation axis: what the player collects and how it makes them stronger
- The build-defining decision: the choice that creates run-to-run variety
- The difficulty escalation curve: concrete parameters tied to depth (enemy HP per floor, new types at which floors)
- The score formula
- The end conditions (death, extraction, boss defeat) and what the player sees at each
- The content catalog scope: how many items/cards/relics, how they're structured in the content service
- The shop design (if any): what's for sale, at what prices, how often shops appear

## Pitfalls

- **Flat difficulty.** If floor 1 and floor 10 feel the same, the run has no arc. Escalation is load-bearing for this archetype.
- **No build diversity.** If the optimal strategy is the same every run, replayability collapses. Ensure enough randomness in what's offered (items, paths, events) that the player must adapt.
- **Encounter monotony.** All-combat runs are exhausting. Intersperse non-combat nodes (shops, events, rest) to create pacing variety.
- **Invisible power growth.** The player should feel stronger as the run progresses. If stat increases don't produce visible outcome changes (enemies die faster, new abilities fire, bigger numbers appear), the accumulation feels hollow.
- **Over-complex within-encounter mechanics.** The encounter-level decision should be learnable in 30 seconds. The run-level decisions (build choices, routing) are where depth lives. Don't put a full tactical RPG inside each room.
