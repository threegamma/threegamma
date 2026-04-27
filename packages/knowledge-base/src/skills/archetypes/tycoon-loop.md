---
slug: tycoon-loop
name: Tycoon and management loop
triggers: [tycoon, management game, business sim, shop keeper, restaurant manager, factory, build and manage, expand, optimize, supply and demand, profit, employees, customers, production chain, theme park, hospital, city builder, empire]
relatedSkills: [resource-economy, time-abstraction, difficulty-escalation, autonomous-behavior, long-term-progression]
---

# Tycoon and management loop

The user wants to build and run a machine that makes money. A business, a farm, a hospital, a zoo, a factory — the player makes purchasing, staffing, and expansion decisions to grow revenue and capacity, then watches the system operate and adjusts. Zoo Tycoon, Theme Hospital, Kairosoft games, Lemonade Stand. The player is the manager, not a character inside the world.

## Reshape to the platform

The aspirational version is often real-time and spatially rich — dragging buildings onto a map, watching customers walk around, zooming into detail. The reshape:

- **Tick-based, not real-time.** The player makes decisions, advances time, sees results. No continuous simulation. See `time-abstraction`.
- **List/grid management, not freeform placement.** The platform renders on mobile. A tycoon with pre-defined slots or zones works; freeform spatial building doesn't. Think "buy enclosure from a list" not "drag enclosure onto terrain."
- **No continuous idle income.** No server-side loop between sessions. If the player wants "income while away," compute elapsed time on reopen and apply as a batch with a soft cap. See `time-abstraction`.
- **Cap the simulation scale.** A tycoon managing 3–5 zones with a roster of staff and inventory fits a phone screen. SimCity-scale doesn't.

## The core experience

The feeling is *watching your creation grow*. The player invests, the system operates, revenue flows, and the player reinvests — and each cycle the operation is bigger, more complex, and more rewarding to observe. The empire the player sees at the end of a session should look noticeably different from where they started.

The tension comes from *scarcity and trade-offs*. The player can't afford everything and must choose between competing investments. Do you expand capacity or upgrade quality? Hire more staff or invest in research? The interesting moment is when the player wants two things and can only afford one.

The satisfaction loop has two speeds: *micro* (each tick, did I earn more than I spent? which items sold?) and *macro* (across many ticks, my operation has grown from a stall to an empire). Both must land — micro for engagement, macro for pride.

## The structural decisions

1. **What does the player manage?** Name the entities:
   - **Physical assets** — buildings, machines, land plots, enclosures, rooms. Capacity limits and placement constraints.
   - **Staff / workers** — hired entities that operate assets. Skills, salaries, morale, specializations.
   - **Inventory / stock** — goods that flow through the system (raw materials → products → sales).
   - **Customers / visitors** — demand-side entities that arrive, have needs, and generate revenue if served.
   - Not every tycoon has all four. Name what exists in this game.

2. **The economic loop.** How money flows — the spine of the game. Per `resource-economy`:
   - **Income sources** — what generates revenue and at what rate.
   - **Cost structure** — what drains revenue (salaries, materials, maintenance, upkeep).
   - **Profit margin** — the gap between income and costs is what the player reinvests. Spec concrete numbers: starting capital, item costs, income per customer, salary per staff, upkeep per building.

3. **The time structure.** How the simulation advances. Per `time-abstraction`:
   - **Tick = a business period** (a day, a shift, a week, a season).
   - **Session length** — how many ticks per session.
   - **Between ticks** — the player makes investment decisions, then advances time to see results.

4. **Expansion and progression.** How the system grows:
   - **Horizontal** — more of the same (more enclosures, more menu items).
   - **Vertical** — better versions (upgrades, research, tier unlocks).
   - **Unlock gates** — new types or features at revenue milestones or research completion. Per `long-term-progression`.
   - What's the end state? Revenue target, surviving N ticks, building a specific thing, or open-ended with leaderboard?

5. **Threats and pressure.** What prevents passive growth forever. Per `difficulty-escalation`:
   - **Rising costs** — upkeep scales with size.
   - **Competition** — prices drop, customers become harder to attract.
   - **Random events** — equipment breaks, staff quits, weather damage, inspection fines.
   - **Demand shifts** — what customers want changes over time.
   - **Bankruptcy** — if costs exceed revenue too long, the game ends.

## Composition

Almost always:
- `resource-economy` — the economic loop is the entire game
- `time-abstraction` — tick-based simulation is the engine
- `difficulty-escalation` — rising costs, competition, and events create pressure

Often:
- `autonomous-behavior` — entities (staff, customers, creatures) acting on their own between ticks makes the sim feel alive
- `long-term-progression` — unlock trees, research, tiered upgrades

## Defaults

- **Solo.** Competitive leaderboard for comparing performance across players.
- **Persistent across sessions** for longer tycoons. Single-session works for short-form (lemonade stand, one-day café).
- **Standard play style.** Daily-seeded variants (same starting conditions and event sequence) work well.
- **High-score leaderboard** by profit, revenue, or composite score.

## Common over-asks

- **"Real-time management."** Reshape to tick-based: decide, advance, observe. The satisfaction is in the strategy, not the reflexes.
- **"Thousands of items/buildings."** Cap the catalog at what fits a phone screen and a single-session attention span. A focused set with clear strategic roles beats quantity.
- **"Multiplayer competition."** Viable as parallel play with shared leaderboard (who built the most profitable zoo in 30 days?). Direct interaction (trading, competing for customers) is much harder. Default to solo with leaderboard.
- **"City-scale simulation."** Scale to what fits on a phone screen. A few zones of a city, not a full SimCity.
- **"Continuous idle income."** Compute on reopen from elapsed time. Cap offline earnings. See `time-abstraction`.

## What to spec

- The entities: what the player buys, hires, builds, and sells — with costs and revenue for each
- The economic loop: starting capital, income formula, cost formula, target profit margin at early/mid/late game
- The time structure: tick unit, session length, what the player does between ticks
- The expansion path: what unlocks when, what the progression milestones are
- The threats: what creates pressure, when threats appear, how severe they are
- The win/end condition: revenue target, time limit, bankruptcy threshold, or open-ended with leaderboard
- The customer/demand model (if applicable): how customers arrive, what they want, what makes them leave
- The tick recap: what the player sees after each tick — revenue, costs, profit, notable events

## Pitfalls

- **No scarcity.** If the player can always afford everything, there are no decisions. The economy must force trade-offs.
- **Invisible operations.** If the tick runs and the player just sees numbers change, the sim feels like a spreadsheet. Show the system operating — customers moving through, staff working, products being made.
- **Flat difficulty.** If costs don't rise and threats don't appear, the player just accumulates forever. The game needs pressure to keep decisions interesting.
- **Too many entity types at once.** Introduce entities gradually through unlocks. Starting with everything available is overwhelming and removes the progression arc.
- **No recap.** After each tick, the player needs to see what happened — what earned, what cost, what events fired. Silent ticks feel like nothing happened.
