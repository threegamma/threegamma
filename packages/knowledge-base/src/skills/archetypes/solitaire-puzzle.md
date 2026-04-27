---
slug: solitaire-puzzle
name: Solitaire and patience puzzle
triggers: [solitaire, patience, klondike, spider solitaire, freecell, pyramid, mahjong solitaire, tile matching solo, solo card puzzle, single player card game, solo puzzle]
relatedSkills: [card-game, hidden-information]
---

# Solitaire and patience puzzle

The user wants a quiet solo puzzle against a layout. Rearrange or eliminate cards/tiles to reach a goal state — clear the board, sort all cards into foundations, match all pairs. Klondike, Spider, FreeCell, Pyramid, Mahjong Solitaire. No opponents — the tension comes from incomplete information, constrained moves, and the possibility of reaching an unwinnable state.

## Reshape to the platform

Solitaire is naturally turn-based. The main concerns are mobile layout and UX:

- **Lots of visual state on a small screen.** Klondike has 7 tableau columns, 4 foundations, a stock, and a waste pile. Compressed cascades (overlapping cards showing only top edges of hidden cards) save vertical space. Foundations and stock go in the header area.
- **Tap-to-auto-move is essential.** Tapping a card that has only one valid destination should move it automatically. Double-tap to send to foundation. This dramatically reduces tap count and frustration on mobile.
- **Undo is a modern expectation.** Decide: unlimited (casual), limited (strategic cost), or none (purist). Unlimited is the default unless the user wants challenge.

## The core experience

The feeling is *meditative unraveling*. The player sees a tangled layout and slowly teases it apart, each move revealing new possibilities or closing doors. The pleasure is in the flow state — a quiet back-and-forth between planning and execution.

The tension is subtle but real: every move that frees one stack may block another. The player is always a few moves from being stuck, and good play is about seeing ahead and keeping the most future options open. Some deals are unwinnable — part of solitaire's character is accepting that, trying anyway, and knowing the difference.

For daily-seeded variants, the tension shifts: now it's not just "can I solve it" but "can I solve it better than everyone else" — fewer moves, faster time, higher score.

## The structural decisions

1. **Layout structure.** How cards/tiles are arranged at the start:
   - **Tableau columns** — cascading face-down stacks with face-up top cards (Klondike). Uncovering hidden cards is the primary driver.
   - **Pyramid / grid** — cards in a fixed spatial arrangement (Pyramid, Golf). Cards are removed by matching rather than moved.
   - **Tile layers** — 3D stacked tiles where only unblocked tiles are playable (Mahjong Solitaire). Visual depth replaces column depth.
   - **Full-information layout** — all cards face-up from the start (FreeCell). Pure sequencing puzzle with no discovery.

2. **Legal moves.** What the player can do:
   - **Build on tableau** — place a card onto another following a stacking rule (Klondike: descending rank, alternating color).
   - **Move to foundation** — place a card onto a sorted goal pile (Klondike: ascending by suit from Ace).
   - **Remove by matching** — select cards meeting a condition (Pyramid: pairs summing to 13; Mahjong Solitaire: matching faces).
   - **Use free cells** — temporary single-card storage (FreeCell). A pressure-relief valve that creates resource management.

3. **Stock and redeal.** How the player accesses cards not in the initial layout:
   - **Stock with waste** — draw one or three cards; only the top of the waste is playable (Klondike). Number of redeals (unlimited, one, zero) is a major difficulty lever.
   - **No stock** — all cards in the layout from the start (FreeCell, Mahjong Solitaire). The game is fully determined by the deal.

4. **Win and loss.** When the game ends:
   - **Win: all cards to foundation / all tiles removed.**
   - **Loss: no legal moves remain.** Auto-detect when possible.
   - **Partial scoring:** some solitaires score partial progress (cards moved to foundation, hidden cards uncovered). Supports leaderboard play even on unwinnable deals.

5. **Winnability.** Not all deals are solvable. FreeCell is ~99.999% solvable. Klondike draw-3 is ~80%. Design considerations:
   - For daily-seeded games, an unwinnable deal frustrates everyone. Consider pre-validated deals or a known-solvable deal database.
   - If partial scoring is supported, unwinnable deals become a shared challenge rather than a waste.

## Composition

Almost always:
- `card-game` — the substrate: deck, card rendering, fan/cascade layout, card-flight animations

Often:
- `hidden-information` — face-down cards in the tableau are the primary hidden state

Rarely:
- `difficulty-escalation` — difficulty is set by the deal; no mid-game escalation
- `resource-economy` — no currency; free cells are the closest analog to a resource

## Defaults

- **Solo.** Always.
- **Daily play style is the natural fit.** All players face the same deal, compete on score or completion time. Standard (random deal per play) also works.
- **High-score leaderboard** by score, completion time, or moves taken.
- **No rounds.** One deal = one game. Multi-deal sessions track cumulative score.

## Common over-asks

- **"Multiplayer solitaire."** If the user wants competitive solitaire (same deal, race to finish), design as solo with daily play style and a leaderboard. Not a multiplayer game with shared state.
- **"Solitaire with power-ups."** Can work as a roguelike-solitaire hybrid (earn abilities across runs). Within a single deal, treat abilities as limited resources. Keep the core puzzle pure.
- **"Mahjong (the four-player game)."** That's `set-collection`, not this archetype. Clarify what the user means.
- **"Infinite solitaire."** Solitaire is a finite puzzle. For endless play, design as consecutive deals with cumulative scoring.

## What to spec

- The layout: how many columns/positions, how many cards in each, which are face-up vs face-down
- The stacking rules: what can go on what (descending alternating color, ascending same suit, etc.)
- The foundation rules: how cards sort into the goal piles
- The stock rules: draw count (1 or 3), number of redeals, waste pile behavior
- Legal moves: which cards can move, whether partial stacks can move as a group, free cell rules
- Matching rules for removal games: what constitutes a valid match
- Win condition and loss detection
- Scoring: how partial progress is scored for leaderboard purposes
- Undo model: unlimited, limited, or none
- Auto-move and auto-complete behavior (auto-complete when all cards are face-up and the game is trivially winnable)
- For daily mode: whether deals are pre-validated as solvable

## Pitfalls

- **No auto-move.** Making the player manually tap every obvious move (Ace to foundation when no other option exists) is tedious on mobile. Auto-move for forced plays is a baseline expectation.
- **No auto-complete.** When all face-down cards are uncovered and the game is trivially winnable (just moving cards to foundations in order), forcing the player to tap through the sequence is busy work.
- **Unwinnable daily deals.** If all players face the same unsolvable deal, the daily is wasted. Pre-validate or score partial progress.
- **Too many visual zones.** Seven tableau columns + four foundations + stock + waste = twelve zones on a phone screen. Compress cascades aggressively and put small zones in the header.
- **Missing the "almost" moment.** Being one card away from clearing and getting stuck is solitaire's signature emotional beat. The design should let this happen — don't auto-solve too early. Auto-complete only when it's truly trivial, not when it's merely likely.
