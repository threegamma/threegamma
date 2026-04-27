---
slug: resource-economy
name: Resource economy and scarcity
triggers: [currency, coins, gold, money, buy, sell, shop, economy, resource management, inventory limit, crafting cost, spend, earn, budget, scarcity, trade]
relatedSkills: [long-term-progression, difficulty-escalation, time-abstraction]
---

# Resource economy and scarcity

Most games beyond pure puzzles have something the player earns, spends, or risks losing. Currency, health, ammo, food, oxygen, reputation, time itself. The design question is not whether to have resources but how many, how they flow, and what makes spending them feel like a real decision.

## The three design questions

1. **What are the resources and how many?** Name each one. One primary currency is clean. Two interacting currencies (gold + reputation, food + materials) create interesting tradeoffs. Three or more need strong justification — each additional resource is a cognitive tax.

2. **How do resources flow?** For each resource:
   - **Source** — where does it come from? Enemy drops, per-turn income, player actions, time passage, external events.
   - **Sink** — where does it go? Purchases, upkeep costs, decay, event penalties, crafting.
   - **Velocity** — how fast does it flow in each direction? If income vastly exceeds expenses, there's no scarcity. If expenses vastly exceed income, there's no agency. The ratio is the design.

3. **What makes spending painful?** A resource the player never worries about losing isn't a resource — it's a score counter. Scarcity comes from: limited income rate, competing demands for the same pool, irreversibility of purchases, opportunity cost (buying A means you can't buy B), or decay/loss risk.

## Resource archetypes

- **Spendable currency** — earned and spent freely. Gold, coins, credits. The vanilla shape. Works when the shop offers meaningful choices and income doesn't trivialize prices.
- **Depletable budget** — starts full, drains over time or with actions. Health, oxygen, fuel, stamina. Creates urgency. The player is always losing and must act to slow or reverse the drain.
- **Upkeep drain** — a standing cost each tick. Food for creatures, salaries for staff, maintenance for buildings. Creates a floor of required income before discretionary spending is possible. Pairs with `time-abstraction`.
- **Opportunity resource** — not spent explicitly but consumed by choosing one option over another. Action slots per turn, deck slots, inventory capacity. Scarcity through constraint, not expenditure.
- **Risk currency** — gained by taking risks, lost on failure. Reputation, heat, suspicion. Creates a push-your-luck dynamic.

Most games use one or two of these. Name which shapes each resource follows.

## Balancing the economy

The economy is balanced when the player regularly faces meaningful spending decisions — moments where they want two things but can only afford one. Signs of imbalance:

- **Flooded** — the player accumulates faster than they can spend. Fix by adding sinks (upkeep, decay, new purchase categories) or reducing sources.
- **Starved** — the player can never afford anything interesting. Fix by increasing income, reducing prices, or adding alternative earning paths.
- **Solved** — one spending strategy dominates all others. Fix by adding competing demands or randomizing what's available.
- **Invisible** — the player doesn't notice resource changes because the numbers are too abstract. Fix by surfacing the resource visually (a shrinking food pile, a draining oxygen bar, a coin counter that animates on change).

Specify concrete numbers in the spec. "Items cost gold" is useless. "Common items cost 10–30 gold, rares cost 80–120, income is ~15 gold per floor cleared" is actionable. The engineer can implement it; the PM can reason about the curve.

## Shops and spending surfaces

If the game has a shop or spending decision point:

- **What's available?** Fixed catalog, rotating selection, or procedurally drawn from a pool? Rotating is usually best — it creates urgency (buy now or lose it) and variety.
- **When can the player spend?** Mid-run shops (between floors), end-of-session upgrades, during gameplay, or at dedicated phase boundaries? Spending during active gameplay adds cognitive load; spending at natural pauses lets the player think.
- **What's the undo model?** Can the player sell back? At a loss? Not at all? Irreversible purchases are more meaningful but more punishing.

## Multi-resource interactions

When two or more resources interact, the interaction is often the core design:

- **Conversion** — spend A to get B (spend gold to buy food). Creates a valuation problem: how much is one unit of A worth in B?
- **Gating** — need minimum A to access option that costs B (need reputation 50 to enter the shop where you spend gold). Progression-gated spending.
- **Tradeoff** — action costs A but generates B (fighting costs health but earns gold). Push-your-luck.
- **Compound cost** — a single purchase costs multiple resources (10 gold + 5 materials). Forces the player to manage multiple stocks simultaneously.

Specify which interactions exist. Don't let the engineer discover the economy by inference.

## What to spec

- Every resource: name, starting value, cap (if any), sources, sinks, velocity
- The spending surfaces: what's for sale, when, at what prices
- The scarcity mechanism: what makes the player unable to buy everything they want
- The balance target: roughly how many turns/floors/ticks of income does a meaningful purchase cost?
- The visual surface: how the player sees each resource (bar, counter, physical pile, inventory slots)

## Pitfalls

- **Currency without scarcity.** If the player can always afford everything, the economy is decoration. Either tighten income, add competing sinks, or remove the currency and let players choose freely.
- **Too many currencies.** Each resource the player must track is cognitive overhead. If two resources always move together or are always spent together, merge them.
- **Hidden economy.** Resources that change without visible feedback feel broken. Every earn and spend should be surfaced — a number changing, a bar moving, a toast announcing the delta.
- **Economy disconnected from the core loop.** If the player earns gold but the interesting decisions are elsewhere, the gold is busywork. Resources should feed directly into the decisions that define the game.
- **Flat pricing.** If all items cost the same amount, there's no spending decision — just a sequence. Vary prices by value, rarity, or timing to create real choices.
