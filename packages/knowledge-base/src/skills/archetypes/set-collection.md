---
slug: set-collection
name: Set-collection and rummy
triggers: [set collection, rummy, gin rummy, canasta, mahjong, rummikub, phase 10, matching sets, melds, runs, deadwood, knock, declare, draw and discard, going gin]
relatedSkills: [card-game, hidden-information]
---

# Set-collection and rummy

The user wants the satisfaction of assembling order from randomness. Draw and discard to form valid groupings — sets (same rank) and runs (consecutive rank in one suit). When satisfied, declare and score. Gin Rummy, Canasta, Mahjong, Rummikub, Phase 10. The pleasure is in curation — each draw-discard cycle improves the hand, and the discard pile reveals what opponents are building.

## Reshape to the platform

These games are naturally turn-based and map cleanly. Key reshape:

- **Use the standard playing-card prefab** for standard-deck variants. Custom card/tile sets go in the content service. See `card-game`.
- **The discard pile is a critical shared state surface.** It must be visible to all players. Display the top card always; optionally show discard history. This is the primary information channel.
- **Mahjong vs Mahjong Solitaire are completely different games.** If the user says "Mahjong" and means the four-player draw-and-discard game, this is the right archetype. If they mean tile-matching solitaire, that's `solitaire-puzzle`. Clarify.

## The core experience

The feeling is *seeing the pattern emerge*. You're dealt a mess of cards. Slowly, through draw and discard, a shape appears — two Kings and you need a third, a run of 4-5-6 and you need the 7. Each turn you get slightly closer, and the tension rises as you approach declaration.

The multiplayer tension is *reading the discard pile*. What your opponent draws from the discard reveals their hand shape. Discarding a card they need is dangerous. Picking from the discard instead of the deck reveals your needs. Good players play two games simultaneously: optimizing their hand and tracking opponents' collections.

The climactic moment is the declaration — knocking, going gin, calling Mahjong. Everything before it is buildup. The design must protect this moment: it should feel earned, surprising to opponents, and consequential for scoring.

## The structural decisions

1. **Valid groupings.** What constitutes a scorable combination:
   - **Sets** — three or four cards of the same rank, any suits.
   - **Runs** — three or more consecutive cards of the same suit.
   - **Both** — most Rummy variants accept sets and runs.
   - **Prescribed sequences** — Phase 10 requires specific combination types per round.
   - **Tile-matching** — Mahjong has its own grouping vocabulary (pongs, chows, kongs).
   - Define minimum and maximum group sizes, whether wilds can substitute, and whether a card can belong to multiple groups (usually no).

2. **Draw source.** Where the player gets new cards:
   - **Deck only** — simpler, less interactive.
   - **Deck or discard pile top card** — Gin Rummy standard. Drawing from discard reveals intent.
   - **Deck or any discard pile card** (taking all cards above it) — Canasta. Larger hand dynamics.
   - **From other players' melds** — Rummikub allows rearranging the shared table.

3. **Meld timing.** When grouped cards are placed on the table:
   - **All at once on declaration** — Gin Rummy. Cards stay hidden until knock/gin. Maximum hidden information.
   - **Progressively during play** — Canasta, standard Rummy. Melds are placed as formed. Reduces hand size, reveals information.
   - **Layoff onto existing melds** — after someone declares, others add cards to existing melds to reduce deadwood.

4. **Declaration / end trigger.** What ends the round:
   - **Knock** — declare when ungrouped cards (deadwood) are below a threshold.
   - **Going gin / going out** — declare with no deadwood. Large bonus.
   - **Stock exhaustion** — draw pile empty; round ends or discard reshuffles.
   - **Mahjong-style** — declaring a complete hand with all cards in valid groups plus a pair.

5. **Scoring.** What determines points:
   - **Deadwood penalty** — ungrouped cards in the loser's hand score against them.
   - **Meld value** — grouped cards score positive points (Canasta bonuses).
   - **Undercut** — if the non-knocking player has equal or lower deadwood than the knocker, they score a bonus. Disincentivizes premature knocking.

## Composition

Almost always:
- `card-game` — the substrate: deck, hand, discard pile, card rendering
- `hidden-information` — hands are private; discard pile reading is the inference game

Rarely:
- `resource-economy` — scoring is the economy; no separate currency
- `difficulty-escalation` — difficulty comes from opponents, not mechanical escalation

## Defaults

- **2–4 players** for rummy variants. Mahjong is traditionally 4. Rummikub supports 2–4.
- **Sequential turns** (draw → optional meld → discard).
- **Win/loss or high-score leaderboard** depending on scoring style.
- **Standard play style.** Daily variants are viable for solo set-collection puzzles (fixed deal) but unusual for multiplayer.

## Common over-asks

- **"Rummy with deck-building across runs."** If cards accumulate across runs, that's a roguelike with set-collection mechanics — see `roguelike-run`. Standard set-collection resets each round.
- **"Mahjong with all variants."** Mahjong has dozens of regional scoring rulesets. Pick one and spec it completely rather than trying to support multiple. Ask the user which variant.
- **"Set-collection but solo."** Works — but the discard-reading dimension disappears. Tension must come from the draw deck and time/move pressure. Consider `solitaire-puzzle`.
- **"Real-time rummy."** Reshape to timed turns: short window (15–30 seconds) to draw, consider, and discard.

## What to spec

- The card/tile set (standard deck, custom, tiles — with full list)
- Valid grouping types (sets, runs, prescribed sequences) with size constraints
- Wild card rules: which cards are wild, how many wilds per group, can a group be all wilds
- Draw rules: from deck, from discard (top only or deep draw), from other players' melds
- Discard rules: mandatory discard after drawing? Can you discard what you just drew?
- Discard pile visibility: full history or top card only
- Meld timing: hidden until declaration, or placed during play
- Layoff rules: can other players add to existing melds after declaration
- Declaration trigger: knock threshold, gin/out condition, stock exhaustion
- Scoring formula: deadwood values, meld bonuses, undercut bonus, game-winning threshold
- Round structure: single round or play to a score target

## Pitfalls

- **Discard pile ignored in the design.** The discard pile is the most important shared state. If it's just "a pile of cards," the multiplayer dimension is missing. Design its visibility, drawing rules, and strategic implications deliberately.
- **No decision at draw.** If the player always draws from the deck (never from discard), the information game disappears. The choice between deck and discard should be meaningful and frequent.
- **Premature knocking too safe.** If knocking at any deadwood level has no downside, players knock immediately. The undercut mechanic (or equivalent) creates push-your-luck tension around when to declare.
- **Wild cards too abundant.** If wilds are cheap and plentiful, forming melds is trivial. Wilds should be scarce enough that having one feels valuable.
