# Memory

A solo card-matching game where you flip pairs of cards to find matches.

## Players

1 player

## Components

- 8 pairs of matching cards (16 cards total)
- Each pair has a unique symbol/image
- Cards are placed face-down in a 4x4 grid

## Setup

1. Shuffle all 16 cards
2. Arrange face-down in a 4x4 grid
3. Set move counter to 0
4. Set pairs found to 0

## Objective

Find all 8 matching pairs in as few moves as possible.

## Turn Structure

Each turn (one "move"):

1. **First flip**: Player taps a face-down card to reveal it
2. **Second flip**: Player taps a different face-down card to reveal it
3. **Check match**:
   - If cards match: Keep both face-up, increment pairs found
   - If cards don't match: Flip both back face-down after a brief delay
4. Increment move counter

## Winning

The game ends when all 8 pairs are found.

Display final stats:

- Total moves taken
- "Perfect" badge if completed in exactly 8 moves (minimum possible)

## Card Symbols

Use 8 distinct, easily recognizable symbols:

- 🍎 🍊 🍋 🍇 🍓 🍒 🥝 🍑

Or simple shapes/colors if emojis unavailable.

## Display

- 4x4 grid of cards
- Face-down cards show a consistent back design
- Face-up cards show their symbol
- Matched pairs stay revealed
- Current move count
- Pairs found (X/8)

## Timing

When two non-matching cards are revealed:

- Keep both visible for 1-2 seconds so player can memorize
- Then flip both back to face-down

## Example Game

```
Initial grid (all face-down):
[?] [?] [?] [?]
[?] [?] [?] [?]
[?] [?] [?] [?]
[?] [?] [?] [?]

Move 1: Flip (0,0) and (1,2)
[🍎] [?] [?] [?]
[?] [?] [🍊] [?]
[?] [?] [?] [?]
[?] [?] [?] [?]
No match - cards flip back

Move 2: Flip (0,0) and (2,1)
[🍎] [?] [?] [?]
[?] [?] [?] [?]
[?] [🍎] [?] [?]
[?] [?] [?] [?]
Match! Cards stay revealed.

Moves: 2 | Pairs: 1/8
```

## Edge Cases

- Player cannot flip an already-matched card
- Player cannot flip the same card twice in one turn
- If player taps a face-up card, ignore the tap
