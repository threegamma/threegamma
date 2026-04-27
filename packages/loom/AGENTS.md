# Loom Framework

TypeScript framework for AI-generated multiplayer turn-based games.

## Architecture

```
sdk/            Game-facing library (Game, Phase, State, Services, Utils)
  core/         Types, services, data utilities, serialization
  utils/        Array and random utilities (shuffle, deal, randomChoice, etc.)
  services/     Service interfaces (LLMService, ContentService, etc.)
  data/         Data schemas (PlayingCard, Letter, Dice)
runtime/        Game execution (LoomRoom, service implementations)
games/          Example games using the framework
```

Games have two sides:

- **Server** — Game definition, phases, state, services (runs in the Loom runtime)
- **Client** — React app rendered in an iframe (uses `@fifth-door/loom-client`)

The boundary between them is `clientState()` — a function that transforms full server state into per-player visible state.

## Core Concepts

**AI implements game logic via Phases. Framework handles everything else.**

### Game Definition

Games are defined with a manifest (static metadata) and runtime (behavior).
The `Game` type requires state and action types: `Game<State, Action, ClientState?, Settings?>`.

```typescript
type MyAction = { name: "play"; data: { cardId: string } } | { name: "draw" };

export const myGame: Game<MyState, MyAction> = {
  manifest: {
    name: "My Game",
    minPlayers: 2,
    maxPlayers: 4,
    leaderboardMode: "competitive",   // or "high_score", "low_score", "win_loss", "none"
    playStyle: "standard",            // or "daily"
    description: { ... },
    llm: { ... },     // Optional: LLM calls
    assets: { ... },  // Optional: Asset declarations
  },
  runtime: {
    phases: {
      playing: { ... },
      selectSuit: { ... },
    },
    initialPhase: "playing",
    setup: async (services, players, settings) => new MyState(players),
    clientState: (state, viewerId, isComplete, phase) => ({ ... }),
  },
};
```

### GameState

Extend `GameState` to define your game's state using **plain data**:

```typescript
class MyState extends GameState {
  players: Player[] = [];
  currentPlayer = 0;
  deck: CardData[] = [];
  hands = new Map<number, CardData[]>();
  scores: Record<number, number> = {};
}
```

**Supported types:**

- Primitives (string, number, boolean)
- Arrays of plain data
- Maps (serialized as [key, value] pairs)
- Sets (serialized as arrays)
- Nested plain objects

### Phases

Phases control what actions are valid for which players. Use a new phase when the interaction contract changes:

- Different players gain or lose action authority (czar judges while others wait)
- The entire action vocabulary changes (setup mode vs. battle mode)
- A temporary sub-interaction needs its own action handler (select a suit after playing a wild card, then return to play)
- Non-interactive server-side transitions (deal cards, start a new round)

For sub-screens within a single player's flow (shops, confirmations, result reveals), use state-driven action sets within one phase — return different actions from `getActions` based on state.

Actions are defined as discriminated unions in `state.ts` for type safety:

```typescript
// state.ts — shared between server and client
export type PlayingAction = { name: "play_card"; data: { cardId: string } } | { name: "draw_card" };

// phases.ts
export const phases: Record<string, Phase<MyState, PlayingAction>> = {
  playing: {
    async getActions(services, state, playerId) {
      if (playerId !== state.currentPlayer) return [];
      const hand = state.hands.get(playerId) ?? [];
      return [
        ...hand
          .filter((c) => canPlay(state, c))
          .map((c) => ({
            name: "play_card" as const,
            label: `Play ${c.rank}`,
            data: { cardId: c.id }
          })),
        { name: "draw_card", label: "Draw a card" }
      ];
    },

    async onAction(services, state, playerId, action) {
      if (action.name === "play_card") {
        playCard(state, playerId, action.data.cardId);
        return { state };
      }
      if (action.name === "draw_card") {
        // ... draw logic
        return { state };
      }
      return { state };
    }
  } satisfies Phase<MyState, PlayingAction>
};
```

The `satisfies` operator ensures type-safe action handling while maintaining compatibility with the `Game` interface.

### Phase Stack

Phases form a stack at runtime:

1. Game starts with `initialPhase` at bottom of stack
2. `push: "phaseName"` adds a phase on top
3. `pop: true` removes top phase, returns to previous
4. `reset: "phaseName"` clears stack and starts fresh

**Round-based games** use a non-interactive phase as `initialPhase` (e.g. `roundStart`) that does per-round initialization in `onEnter` and navigates to the first interactive phase. This ensures every round — including the first — goes through the same setup path.

### clientState

The `clientState()` function is the security boundary between server and client. It receives the full server state and a viewer ID, and returns only what that player should see:

```typescript
clientState: (state, viewerId, isComplete, phase) => {
  const hand = state.hands.get(viewerId) ?? [];
  return {
    hand,
    topDiscard: state.discardPile.at(-1) ?? null,
    drawPileCount: state.drawPile.length, // Count only — no card data
    currentPlayer: state.currentPlayer,
    players: state.players.map((p) => ({
      playerId: p.id,
      username: p.username,
      cardCount: state.hands.get(p.id)?.length ?? 0
    }))
  };
};
```

**Key rules:**

- Never send hidden game info (opponent hands, deck order, secret words, unrevealed answers)
- Send derived flags/counts instead of raw data
- Use `isComplete` to reveal game end state (e.g. secret word, revealed answers)

### Actions

Players interact with games by sending actions from the client. The server handles them in `onAction`:

```typescript
// Client: send actions via useAction hook with action type for type safety
import { useAction } from "@fifth-door/loom-client";
import type { PlayingAction } from "../state";

const action = useAction<PlayingAction>();
action("play_card", { cardId }); // ✓ type-checked
action("play_card", { wrong: 1 }); // ✗ compile error
```

To derive interactivity from available actions (what the player can do), use `useActions` with the **specific action type** and name:

```typescript
// Client: derive interactive elements from actions
import { useAction, useActions } from "@fifth-door/loom-client";
import type { PlayCardAction, PlayingAction } from "../state";

const action = useAction<PlayingAction>();
// Pass specific action type when accessing .data
const playCardActions = useActions<PlayCardAction>("play_card");
const playableCardIds = useMemo(
  () => new Set(playCardActions.map(a => a.data.cardId)),
  [playCardActions]
);

// Only make playable cards interactive
<Card playable={playableCardIds.has(card.id)} onClick={() => action("play_card", { cardId: card.id })} />
```

This ensures the client's interactive state matches exactly what the server allows via `getActions`.

For view routing — deciding which screen to show based on available actions — use `useAllActions`. This is the primary mechanism for client-side view routing (not phase names):

```typescript
import { useAllActions } from "@fifth-door/loom-client";
import type { GameAction } from "../state";

const allActions = useAllActions<GameAction>();
const canSubmit = allActions.some(a => a.name === "submitCards");
const canJudge = allActions.some(a => a.name === "selectWinner");

if (canJudge) return <JudgingUI />;
if (canSubmit) return <SubmissionUI />;
```

### Action shape in getActions

Every action returned from `getActions` must have:

- `name` — action identifier (matches `onAction` handler)
- `label` — **required** human-readable description (shown to bots, used for accessibility)
- `description` — optional longer explanation
- `data` — action payload (if the action type has data)
- `input` — constraints for free-form input (see below)

```typescript
return [{
  name: "play_card",
  label: "Play the Ace of Spades",  // Required
  data: { cardId: "ace-spades" }
}];
```

### Input constraints for free-form actions

When an action accepts free-form input (text, numbers), use `input` constraints to tell bots what's valid. Without constraints, bots see an action but don't know what to submit.

**Constraint types:**

| Type     | Fields                              | Purpose                                          |
| -------- | ----------------------------------- | ------------------------------------------------ |
| `text`   | `minLength`, `maxLength`, `pattern` | Text entry (guesses, answers)                    |
| `number` | `min`, `max`                        | Numeric input (bid amount, quantity)             |
| `select` | `options`, `min`, `max`             | Pick from choices (multiple select if `max > 1`) |

```typescript
// Text input — Wordle-style word guess
getActions(_services, state, _playerId) {
  return [{
    name: "guess",
    label: `Submit a ${state.wordLength}-letter word`,
    input: {
      value: { type: "text", minLength: state.wordLength, maxLength: state.wordLength },
    },
  }];
}

// Number input — bidding
getActions(_services, state, playerId) {
  const maxBid = state.chips.get(playerId) ?? 0;
  return [{
    name: "bid",
    label: "Place your bid",
    input: {
      amount: { type: "number", min: 1, max: maxBid },
    },
  }];
}

// Select input — pick 4 words from a board
getActions(_services, state, _playerId) {
  return [{
    name: "guess",
    label: "Select 4 words",
    input: {
      words: {
        type: "select",
        options: state.board.map((word, i) => ({ id: String(i), label: word })),
        min: 4,
        max: 4,
      },
    },
  }];
}
```

**Every action in `onAction` must appear in `getActions`.** Bots can play any game — complex client UIs (path tracing, drag-and-drop) don't excuse missing actions.

**When to use constraints vs. multiple actions:**

- **Multiple actions** — Player picks one discrete choice (tap a tile, play a card). Return one action per valid choice. Bots can only choose from what `getActions` returns — never use placeholder `data` values.
- **Constraints** — Player provides structured input (text, numbers, coordinates, multi-select). Use `input` with appropriate constraint types.

```typescript
// ❌ WRONG — if player can pick from 10 items, bot only sees 1 action
return [{ name: "pick", data: 0 }];

// ✓ Multiple actions — one per valid choice
return validChoices.map(c => ({ name: "pick", data: c.id, label: c.name }));

// ✓ Constraints — structured input
return [{ name: "guess", input: { word: { type: "text", maxLength: 5 } } }];
```

### onEnter

Called when a phase becomes active. Returns `PhaseResult` — either `{ state }` to stay, or navigate immediately.

**Interactive phases** — do setup, then stay:

```typescript
async onEnter(services, state) {
  state.secretWord = await services.words.getRandomWord();
  return { state };
}
```

**Non-interactive phases** — do work, then navigate away immediately:

```typescript
roundStart: {
  async onEnter(services, state) {
    state.currentPlayer = getNextPlayer(state);
    dealCards(state);
    return { state, reset: "playing" };
  },
}
```

## Services

All service methods return Promises. Always await them.

```typescript
// Feedback events
await services.events.toast({ message: "Correct!", type: "success" });
await services.events.animate("score", "pulse");
await services.events.playSound("card-flip");

// LLM calls (declared in manifest.llm)
const result = await services.llm.call("judgeAnswer", { answer, expected });

// Content (declared in manifest.content)
const today = await services.date.today();
const puzzle = await services.content.require<DailyPuzzle>("puzzle", today);
const items = await services.content.list<Question>("questions"); // keyed collections

// Random (seeded for reproducibility)
const card = await services.random.randomChoice(deck);
```

## React Client

The client is a React app using `@fifth-door/loom-client`. Key primitives:

- `useGameState<T>()` — typed client state, viewerId, isComplete
- `useAction<TAction>()` — type-safe action dispatch (pass action union from `state.ts`)
- `GameShell` — layout shell with header and game canvas
- UI components: `Card`, `Fan`, `Button`, `Input`, keyboards, `TurnIndicator`, etc.

The client renders inside `GameShell`, which provides the platform shell:

```tsx
<GameShell
  headerContent={<GameTimer />} // Header area (optional)
  keyboardArea={<Keyboard />} // Pinned below game canvas (optional)
>
  <AvatarBar players={displayPlayers} /> {/* Avatar bar for multiplayer */}
  {/* children = the full game canvas — game defines its layout */}
  <Board />
</GameShell>
```

## Game Directory Structure

```
games/
  my-game/
    index.ts           # Game definition (manifest + runtime + clientState)
    state.ts           # Shared state types (server + client)
    server/
      phases.ts        # Phase definitions
      helpers.ts       # Game-specific logic
    client/
      index.tsx        # React entry point
      store.ts         # Zustand store (optimistic updates, UI state)
```

## Key Files

- `runtime/Room.ts` - LoomRoom class (game execution)
- `sdk/core/Game.ts` - Game, Phase, PhaseResult interfaces
- `sdk/core/GameState.ts` - GameState base class
- `sdk/core/services/` - Service interfaces
- `sdk/core/data/` - Data utilities (PlayingCard, Letter, Dice)
- `sdk/core/utils/` - Array and random utilities

## Framework Design Principles

### Manifest-Service Pattern

**Manifests** = Declarative definitions in `Game.manifest`

- Describe "what the game needs"
- Examples: `llm`, `content`, `assets`

**Services** = Runtime resolution in `ServiceContext`

- Describe "how to fulfill what the game needs"
- Examples: `LLMService`, `ContentService`, `AssetService`

### Phase Stack

Phases use a stack model for nested interactions:

- Push for temporary modes (suit selection, card discard)
- Pop to return to previous context
- Reset for new rounds/turns

## Improving the Framework

Fix at the highest level possible:

1. **Runtime automation** — Eliminate the concern entirely so neither agent nor game author thinks about it. Phase stack management, action validation in `runtime/`.
2. **SDK additions / API design** — New utilities, types, hooks, or structural changes that make the right thing easy and the wrong thing hard. `sdk/core/`, `loom-client/` hooks, type constraints.
3. **Examples** — Show the correct pattern in golden games the agent discovers via search. `games/`.
4. **Search index entries** — Contextual guidance surfaced only when relevant queries match. Pattern detectors in `search/patterns/`.
5. **Prompts & AGENTS.md** — Always-present documentation and behavioral instructions. `AGENTS.md` files, `prompt.ts`.

## Loom SDK Versioning

The Loom SDK version is tracked in `packages/loom/src/sdk/core/version.ts` as `LOOM_SDK_VERSION`. This version is stamped on every `gameVersion` row so we know which SDK a game was built against.

**When to bump:** Any change to files under `packages/loom/src/sdk/` that affects the game-facing API must include a version bump. Use semantic versioning:

| Change type          | Semver  | Examples                                                                                                                            |
| -------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| **Major** (breaking) | `X.0.0` | Removing/renaming exports, changing a phase handler signature, removing a service method, changing `GameState` serialization format |
| **Minor** (additive) | `0.X.0` | Adding new data utilities, adding optional fields to existing types, adding a new service method, adding a new utility function     |
| **Patch** (fix)      | `0.0.X` | Fixing a bug in a data utility, correcting default values, fixing type exports                                                      |
