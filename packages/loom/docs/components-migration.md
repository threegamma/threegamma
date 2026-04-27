# Component Architecture

## The Problem

Building games that span digital-native (Wordle) and digitized-physical (Scrabble, cards) surfaced a fundamental tension:

**What are the right primitives when games need to:**

- Reveal content (answers appearing) vs. move objects (playing cards)
- Arrange items in layouts vs. layer items on positions
- Animate visibility changes vs. animate spatial changes
- Prevent hidden data from reaching the client

Through iteration, we discovered these are **two parallel patterns** with distinct semantics, security models, and animation systems.

---

## Attempt 1: GameObjects + Renamed Primitives

**Idea:** Bundle schema + utilities + render into `GameObject()`. Rename primitives for layout behavior (Surface, Row, Stack).

```typescript
const PlayingCard = GameObject({
  schema: z.object({ suit, rank }),
  utilities: { create, createStandardDeck },
  render: (card, opts) => Surface(card.id, opts.faceUp ? 0 : 1, { ... })
});
```

**Why it didn't work:**

- Too much infrastructure for simple games
- `GameObject.render()` added indirection without benefit
- Schema/utilities weren't actually needed at render time
- No clear pattern for what should be hidden vs visible

---

## Attempt 2: Marks + Pieces (Current)

**Insight:** Games have two fundamentally different content types:

| Aspect     | Marks                    | Pieces              |
| ---------- | ------------------------ | ------------------- |
| Metaphor   | Data on screen           | Object on table     |
| Examples   | Letters, answers, scores | Tiles, chips, cards |
| Visibility | `revealed` flag          | `faceUp` / flip     |
| Movement   | None (appears in place)  | Between containers  |
| Animation  | Fade in, slide reveal    | Move, arc, 3D flip  |

### The Model

```
MARKS (appear in place)                 PIECES (move between containers)
├── HangmanCell                         ├── Tile
├── WordleCell                          ├── Chip
├── GameshowAnswer                      │
├── WordCell                            └─► placed in SLOTS
└── MarkCell                                ├── TileSlot
                                            ├── ChipSlot
                                            └── CardSlot
```

**Key distinction:** Marks reveal content in place. Pieces are physical objects that exist in containers and can move between them.

### Directory Structure

Components organized by behavioral category (`kind` field):

```
components/
├── marks/           # Content that reveals in place (kind: "mark")
│   ├── HangmanCell  # Letter with blank → revealed transition
│   ├── WordleCell   # Letter with colored background
│   ├── GameshowAnswer
│   ├── WordCell     # Word in selectable panel
│   └── MarkCell     # Simple grid marker (tic-tac-toe)
│
├── pieces/          # Items that move between containers (kind: "piece")
│   ├── PlayingCard  # Standard playing card
│   ├── TextCard     # CAH-style text card
│   ├── Tile         # Square piece (Scrabble letters)
│   ├── Chip         # Round token (poker chips)
│   └── slots/       # Positions that hold pieces (kind: "slot")
│       ├── TileSlot
│       ├── ChipSlot
│       └── CardSlot
│
├── display/         # Static content (kind: "display")
│   ├── Counter, Timer, Meter
│   ├── Badge, Prompt, Instruction
│   └── Word
│
└── containers/      # Layout arrangement (kind: "container")
    └── Row, Stack, Grid, Cloud
```

### Data Masking: Safe by Construction

Components mask their own data at creation time. No post-processing needed.

```typescript
function HangmanCell(id, char, { revealed }) {
  return {
    kind: "mark",
    type: "HangmanCell",
    id,
    char: revealed ? char : "", // Masked at source
    revealed
  };
}

function PlayingCard(id, suit, rank, { faceUp }) {
  const base = { kind: "card", id, side: faceUp ? 0 : 1, back: { ... } };
  if (faceUp) {
    base.suit = suit;
    base.rank = rank;
    base.front = { ... };
  }
  return base; // No suit/rank/front when face-down
}

function Tile(id, char, { faceUp = true, value }) {
  return {
    kind: "piece",
    type: "Tile",
    id,
    char: faceUp ? char : "",
    value: faceUp ? value : undefined
  };
}
```

The factory decides what to include based on visibility state. Sensitive data never reaches the client.

---

## Code Examples

### Marks: Hangman

Letters reveal when guessed:

```typescript
play: ({ state }) => ({
  children: [
    Row(
      "word",
      state.letters.map((letter) =>
        HangmanCell(letter.id, letter.char, {
          revealed: state.guessedLetters.has(letter.char)
        })
      ),
      { spread: "spread" }
    )
  ]
});
```

### Marks: Crossword

Letters in labeled cells:

```typescript
play: ({ state }) => ({
  children: [
    Grid(
      "board",
      5,
      5,
      state.cells.map((cell) => [
        cell.row,
        cell.col,
        WordleCell(cell.id, cell.char, {
          revealed: cell.solved,
        })
      ])
    )
  ]
});
```

### Pieces: Scrabble-style Board

Tiles dragged between rack and board:

```typescript
play: ({ state }) => ({
  children: [
    Grid(
      "board",
      15,
      15,
      state.positions.map((pos) => [
        pos.row,
        pos.col,
        TileSlot(
          `slot-${pos.id}`,
          pos.tile ? Tile(pos.tile.id, pos.tile.char, { value: pos.tile.value }) : null,
          { label: pos.multiplier ? `${pos.multiplier}×` : undefined }
        )
      ])
    )
  ]
});

player: ({ state, playerId }) => ({
  children: [
    Row(
      "rack",
      state.racks
        .get(playerId)
        .map((tile) => Tile(tile.id, tile.char, { value: tile.value, action: "select" })),
      { spread: "spread" }
    )
  ]
});
```

### Cards: Hand with Fan

Playing cards with flip and actions:

```typescript
player: ({ state, playerId }) => ({
  children: [
    Row(
      "hand",
      state.hands.get(playerId).map((card) =>
        PlayingCard(card.id, card.suit, card.rank, {
          faceUp: true,
          action: canPlay(card) ? "play" : undefined
        })
      ),
      { spread: "fan" }
    )
  ]
});

// Opponent's hand - face down (no suit/rank sent to client)
opponent: ({ state, playerId }) => ({
  children: [
    Row(
      "opponent-hand",
      state.hands
        .get(getOpponentId(state, playerId))
        .map((card) => PlayingCard(card.id, card.suit, card.rank, { faceUp: false })),
      { spread: "tight" }
    )
  ]
});
```

---

## Summary

| Concern             | Attempt 1                          | Attempt 2                                      |
| ------------------- | ---------------------------------- | ---------------------------------------------- |
| Agent mental model  | One complex GameObject abstraction | Two simple patterns: marks reveal, pieces move |
| Data security       | Unclear, external                  | Built into component factory                   |
| Adding components   | Extend GameObject class            | Write a factory function, set `kind`           |
| Animation semantics | Implicit                           | Explicit via `kind` field                      |

The key insight: **marks and pieces are fundamentally different**. Marks are data that appears in place. Pieces are objects that exist in containers and move between them. Each has its own visibility model, animation system, and security pattern.

Components are just functions that return plain objects with a `kind` field. The renderer looks at `kind` to know how to animate. Game code uses descriptive factory functions. Security is built-in.
