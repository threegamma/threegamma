# Loom SDK Patterns

Design patterns and implementation guidance for building games. The SDK API Reference lists available types, services, and utilities. This document covers how to use them together.

## How state serialization works

**No getters or methods on state classes.**

State is serialized to JSON across worker boundaries. Only data properties survive—getters and methods are lost. For derived/computed values, use helper functions:

```typescript
// ❌ WRONG: Getters don't survive serialization
class BadState extends GameState {
  words: Word[] = [];
  get remainingWords(): Word[] {
    return this.words.filter((w) => !this.revealedCategories.has(w.category));
  }
}

// ✅ CORRECT: Helper functions in helpers.ts
function getRemainingWords(state: MyState): Word[] {
  return state.words.filter((w) => !state.revealedCategories.has(w.category));
}
```

**Supported types:**

- Primitives (string, number, boolean)
- Arrays of plain data
- `Map<K, V>` for per-player data (hands, scores)
- `Set<T>` for tracking subsets
- Nested plain objects

## How to structure a game

### Game definition

Every game exports a `Game` with a manifest and runtime.
The `Game` type requires state and action types: `Game<State, Action, ClientState?, Settings?>`.

```typescript
type MyAction = PlayingAction | SelectSuitAction;

export const myGame: Game<MyState, MyAction> = {
  manifest: {
    name: "My Game",
    minPlayers: 2,
    maxPlayers: 4,
    leaderboardMode: "competitive",
    playStyle: "standard",
    description: { ... },
  },
  runtime: {
    phases,
    initialPhase: "playing",
    setup: async (services, players) => new MyState(players),
    clientState: (state, viewerId, isComplete, phase) => ({ ... }),
  },
};
```

**Async rule:** All service methods return Promises. Always await calls like `services.random.*`, `services.date.*`, `services.content.*`, `services.llm.*`, and `services.events.*`.

### How to write clientState

`clientState()` is the security boundary. It transforms full server state into what each player sees:

```typescript
clientState: (state, viewerId, isComplete, phase) => {
  const hand = state.hands.get(viewerId) ?? [];
  const topDiscard = state.discardPile.at(-1) ?? null;

  return {
    hand,
    topDiscard,
    drawPileCount: state.drawPile.length,
    currentPlayer: state.currentPlayer,
    playableCardIds: hand.filter((c) => canPlay(state, c)).map((c) => c.id),
    players: state.players.map((p) => ({
      playerId: p.id,
      username: p.username,
      cardCount: state.hands.get(p.id)?.length ?? 0
    })),
    // Reveal secret at game end
    secretWord: isComplete ? state.secretWord : undefined
  };
};
```

**Rules:**

- Never send hidden game info (opponent hands, deck contents, secret words, unrevealed answers)
- Send derived flags and counts instead of raw data (`drawPileCount`, not `drawPile`)
- Compute `playableCardIds` server-side so the client just highlights valid targets
- Use `isComplete` to reveal answers at game end

### How phases work

Phases control what actions are valid for which players. Use a new phase when the interaction contract changes:

- Different players gain or lose action authority (czar judges while others wait)
- The entire action vocabulary changes (setup mode vs. battle mode)
- A temporary sub-interaction needs its own action handler (select a suit after playing a wild card, then return to play)
- Non-interactive server-side transitions (deal cards, start a new round)

For sub-screens within a single player's flow — shops, result reveals, confirmation dialogs, bonus screens — use state-driven action sets within one phase. Return different actions from `getActions` based on state, and the client renders based on which actions are available (see "Action-driven view routing" below):

**Use `createGameFactories` for every server file.** After the state and action types are in scope, declare `const { phase, action, helper } = createGameFactories<State, Action>();` once. Use those local helpers for every phase, every action returned from `getActions`, and every `services`-using helper function. Never write `} satisfies Phase<...>`, `name: "x" as const`, hand-written action accumulator types, `services: ServiceContext<...>` type annotations, or `Parameters<typeof phases.X.onAction>` type extractions.

**`helper` for phase-context functions.** `helper((services, state, ...extras) => ...)` produces functions with the exact shape of phase methods. Use it for any helper that touches `services` or returns a `PhaseResult`. Pure utilities (no `services`, no `state`) stay as plain functions.

**Action `data` typing rule.** In `getActions`, every action with a required `data` field on its type **must** include `data` in the returned object. If the data is supplied later by the player (via `input`), declare the field as optional (`data?: T`) so it can be omitted from the offered action and the type still checks. Mistyping this as `data: T` (required) when the action returns only `input` produces an `AvailableAction<...>` mismatch in `phases.ts` — the most common compile error in generated games.

```typescript
import { createGameFactories } from "@fifth-door/loom";

type GameAction =
  | { name: "answer"; data?: string }       // optional: filled in by `input`, sent by client
  | { name: "pick_upgrade"; data: string }; // required: getActions always pre-fills the choice

const { phase, action } = createGameFactories<MyState, GameAction>();

playing: phase({
  async getActions(services, state, playerId) {
    if (state.upgradeChoices.length > 0) {
      return state.upgradeChoices.map((u) =>
        action({
          name: "pick_upgrade",
          label: u.title,
          data: u.id,
        }),
      );
    }
    return [
      action({
        name: "answer",
        label: "Submit answer",
        input: { value: { type: "text" } },
      }),
    ];
  },

  async onAction(services, state, playerId, action) {
    if (action.name === "answer") {
      state.round++;
      if (state.round % 3 === 0) {
        state.upgradeChoices = generateUpgrades(state);
      }
      return { state };
    }
    if (action.name === "pick_upgrade") {
      applyUpgrade(state, action.data);
      state.upgradeChoices = [];
      return { state };
    }
    return { state };
  },
}),
```

#### Phases for behavioral mode changes

Use phases when the interaction contract changes — different players, different action types:

```typescript
type PlayingAction = { name: "play_card"; data: { cardId: string } } | { name: "draw_card" };
type SelectSuitAction = { name: "pick_suit"; data: string };
type MyAction = PlayingAction | SelectSuitAction;

const { phase, action, helper } = createGameFactories<MyState, MyAction>();

const advanceTurn = helper(async (_services, state) => {
  state.currentPlayer = getNextPlayer(state);
  return { state };
});

export const phases = {
  playing: phase({
    async getActions(services, state, playerId) {
      if (playerId !== state.currentPlayer) return [];
      const hand = state.hands.get(playerId) ?? [];
      return [
        ...hand
          .filter((c) => canPlay(state, c))
          .map((c) =>
            action({
              name: "play_card",
              label: `Play ${c.rank}`,
              data: { cardId: c.id },
            }),
          ),
        action({ name: "draw_card", label: "Draw a card" }),
      ];
    },

    async onAction(services, state, playerId, action) {
      if (action.name === "play_card") {
        playCard(state, playerId, action.data.cardId);
        if (isEight(action.data.cardId)) return { state, push: "selectSuit" };
        return advanceTurn(services, state);
      }
      return advanceTurn(services, state);
    },
  }),

  selectSuit: phase({
    async getActions(services, state, playerId) {
      if (playerId !== state.currentPlayer) return [];
      return ["hearts", "diamonds", "clubs", "spades"].map((suit) =>
        action({
          name: "pick_suit",
          label: suit,
          data: suit,
        }),
      );
    },

    async onAction(services, state, playerId, action) {
      if (action.name === "pick_suit") {
        state.trumpSuit = action.data;
        return { state, pop: true };
      }
      return { state };
    },
  }),
};
```

#### Non-interactive phases for server-side transitions

Use `onEnter` phases for setup work that immediately navigates away:

```typescript
const { phase } = createGameFactories<MyState, MyAction>();

export const phases = {
  roundStart: phase({
    async onEnter(services, state) {
      state.currentPlayer = getNextPlayer(state);
      dealCards(state);
      return { state, reset: "playing" };
    },
    async getActions() { return []; },
  }),
};
```

## Where to put game data

Three options for game data, each with different purposes:

- **Hardcode** — game rules, scoring formulas, grid dimensions, constants. Things intrinsic to how the game works.
- **ContentService** — data that defines what players encounter: level configurations, puzzle definitions, question banks, card sets, enemy layouts. The creator can add, modify, or regenerate this content. Load with `services.content.list()` or `services.content.require()`, declare schema in `manifest.content`.
- **LLMService** — generated fresh per match: trivia questions on a random topic, creative prompts, AI-judged answers. Use when variety matters more than hand-curation, or when the game needs subjective evaluation.

Rule of thumb: if the game has several instances of structured data (levels, puzzles, questions), that's content, not code. If it needs to be novel every match, consider using an LLM.

## GameShell layout

`GameShell` provides the platform shell (chrome header, toasts, tutorials). The game canvas is `children` — the game defines its entire layout within that area, including avatar bar placement.

```tsx
<GameShell
  headerContent={<RoundBadge />} // Header center content (optional)
  keyboardArea={<AlphaKeyboard />} // Pinned below game canvas (optional)
>
  <AvatarBar players={displayPlayers} /> {/* Avatar bar for multiplayer */}
  {/* rest of the game canvas */}
  <MyGameLayout />
</GameShell>
```

| Prop            | Purpose                          |
| --------------- | -------------------------------- |
| `headerContent` | Header center content            |
| `keyboardArea`  | Input keyboard, pinned to bottom |
| `children`      | Game canvas — the game's full UI |

### Layout is game-defined

The game canvas fills the available viewport below the header. It does not scroll by default — content that overflows is clipped. Games lay out their content however makes sense for the game — there are no predefined zones or slots. A card game might split into opponent area / table / player hand. A puzzle game might fill the entire canvas with a grid. A strategy game might use a different arrangement entirely.

**Full canvas** — game fills the entire area:
```tsx
<GameShell>
  <div className="flex flex-col items-center justify-center min-h-full p-4">
    <Board />
  </div>
</GameShell>
```

**Scrollable content with fixed bottom controls:**
```tsx
<GameShell>
  <div className="flex flex-col h-full">
    <div className="flex-1 min-h-0 overflow-y-auto p-3">
      <GameContent />
    </div>
    <div className="shrink-0 p-3">
      <Controls />
    </div>
  </div>
</GameShell>
```

### Header structure

The `Header` component in `GameShell` is a 3-slot layout:

```
┌──────────────────────────────────────────────────────────┐
│ [left: reserved] │ [center: headerContent prop] │ [menu] │
└──────────────────────────────────────────────────────────┘
```

- **Left slot**: Reserved for future framework controls (back button, etc.)
- **Center**: Your `headerContent` prop — timer, score, lives, whatever the game needs
- **Right slot**: Menu button (framework-provided, opens game menu with rules, resign, etc.)

**The menu button is automatic.** The framework provides it — games don't add their own. The menu shows game rules (from the manifest), resign option, and leaderboard access.

**Header is optional.** Many games don't need header content at all. Player count and game title are already shown by the framework. Don't add content just to fill space.

**Space constraint:** The center slot has limited width (~70% of header). Keep content compact — 1-3 small elements max:

- **Good**: Timer, single score counter, `Meter` for lives/mistakes
- **Bad**: Multiple text labels, per-player stats, long strings

## Multiplayer games: showing players

`AvatarBar` and `Avatar` display player identity and turn state in multiplayer games. `AvatarBar` renders a horizontal strip of player avatars — render it as a GameShell child. `Avatar` renders individual avatars for custom spatial layouts (poker tables, board game seats). See `@fifth-door/loom-client` AGENTS.md for `PlayerDisplay` props and per-player stats.

## How player actions work

Players interact by sending actions from the client. The server handles all actions in `onAction`.

**Server — define action types and handle:**

```typescript
type PlayingAction =
  | { name: "guess"; data: string }
  | { name: "play_card"; data: { cardId: string } }
  | { name: "skip" };

async onAction(services, state, playerId, action) {
  if (action.name === "guess") {
    const word = action.data;
    // validate, update state, give feedback
    return { state };
  }
  if (action.name === "play_card") {
    playCard(state, playerId, action.data.cardId);
    return { state };
  }
  return { state };
}
```

**Client — `useAction` hook:**

```tsx
import { useAction } from "@fifth-door/loom-client";
import type { PlayingAction } from "../state";

const action = useAction<PlayingAction>();

action("play_card", { cardId: "ace-spades" }); // ✓ type-checked
action("guess", "HELLO"); // ✓ type-checked
action("skip"); // ✓ no data needed
action("play_card", { wrong: "field" }); // ✗ compile error
```

Pass your action union type to `useAction<T>()` for compile-time validation of action names and data shapes.

### Action shape in getActions

Every action returned from `getActions` must have:

- `name` — action identifier (matches `onAction` handler)
- `label` — **required** human-readable description (shown to bots, used for accessibility)
- `description` — optional longer explanation
- `data` — action payload (if the action type has data)
- `input` — constraints for free-form input (see Input constraints section in `AGENTS.md`)

### Only make valid things interactive

This teaches rules implicitly — players learn what's allowed by seeing what's tappable. Only elements backed by a server action should appear interactive; everything else should look inert. This means the client derives interactivity from available actions, not from its own logic.

Three hooks for reading and dispatching actions:

| Hook | Purpose | Example |
|------|---------|---------|
| `useAction<T>()` | Dispatch an action to the server | `action("play_card", { cardId })` |
| `useActions<T>(name)` | Available actions filtered by name (**name required**) | `useActions<PlayCardAction>("play_card")` |
| `useAllActions<T>()` | All available actions (unfiltered) | `useAllActions<GameAction>()` |

**`useActions` — derive interactivity from specific action types:**

```tsx
import { useAction, useActions } from "@fifth-door/loom-client";
import type { PlayCardAction, PlayingAction } from "../state";

const action = useAction<PlayingAction>();
const playCardActions = useActions<PlayCardAction>("play_card");
const playableIds = new Set(playCardActions.map(a => a.data.cardId));

<Card playable={playableIds.has(card.id)} onClick={() => action("play_card", { cardId: card.id })} />
```

**`useAllActions` — route views based on what the player can do:**

```tsx
import { useAllActions } from "@fifth-door/loom-client";
import type { GameAction } from "../state";

const allActions = useAllActions<GameAction>();
const canPickUpgrade = allActions.some(a => a.name === "pick_upgrade");

if (canPickUpgrade) return <UpgradeScreen />;
return <PlayScreen />;
```

For multiplayer games where a player may have no actions in multiple different modes (waiting during setup vs. waiting during judging), use state flags from `clientState` to distinguish:

```tsx
const { state } = useGameState<MyClientState>();
if (state.phase === "judging") return <JudgingView />;
if (state.phase === "submitting") return <WaitingView />;
```

Both approaches read from what the server provides. Sub-screens within a flow (shops, confirmations, result reveals) use state-driven action sets within one phase rather than phase transitions, since transitions are atomic and the client can't control their timing.

### Client-side state with Zustand

Use a Zustand store for ephemeral UI state and optimistic updates:

```tsx
const useStore = create<GameStore>((set) => ({
  state: initialState,
  viewerId: 0,
  isComplete: false,

  sync: (state, viewerId, isComplete) => set({ state, viewerId, isComplete }),

  // Optimistic action — update locally, send to server
  playCard: (cardId) =>
    set((s) => ({
      state: { ...s.state, hand: s.state.hand.filter((c) => c.id !== cardId) }
    }))
}));

// In component: sync server state on every update
const { state, viewerId, isComplete } = useGameState<MyClientState>();
const sync = useStore((s) => s.sync);
useEffect(() => {
  sync(state, viewerId, isComplete);
}, [state, viewerId, isComplete, sync]);
```

**Never set properties to `undefined` in `set()` calls** — `undefined` overwrites rather than preserves the existing value. Sync should only set server fields; UI state is untouched by the shallow merge. If you need to conditionally reset UI state, use spread to omit the property:

```tsx
// ❌ WRONG: selectedCardIds becomes undefined, crashes with "Cannot read properties of undefined"
set({ state, viewerId, isComplete, selectedCardIds: state.discardComplete ? new Set() : undefined })

// ✅ CORRECT: omit the property entirely so the shallow merge preserves the existing value
set((prev) => ({ state, viewerId, isComplete, ...(state.discardComplete ? { selectedCardIds: new Set() } : {}) }))
```

### Collecting text/keyboard input

The client handles text entry UI. When the player submits, send an action:

```tsx
const [guess, setGuess] = useState("");
const action = useAction<GuessingAction>();

<AlphaKeyboard onKey={(key) => setGuess((g) => g + key)} />
<Button onClick={() => { action("guess", guess); setGuess(""); }}>Submit</Button>
```

### Drag-and-drop interactions

Use drag when the action is _moving something to a destination_. Use tap when the action is _choosing something in place_. If the player is thinking "I want to put this _there_", that's a drag. If they're thinking "I pick _this one_", that's a tap.

| Pattern                  | Drag | Tap      | Why                          |
| ------------------------ | ---- | -------- | ---------------------------- |
| Card from hand → pile    | ✓    | Fallback | Spatial movement to a target |
| Piece → board position   | ✓    | Fallback | Spatial movement to a target |
| Reorder a list           | ✓    |          | Positional rearrangement     |
| Select / toggle an item  |      | ✓        | Choice, not movement         |
| Submit a guess or answer |      | ✓        | Confirmation, not movement   |
| Pick one of N options    |      | ✓        | Selection from a set         |

When drag is primary, keep tap as a fallback. Some players find drag awkward on small screens, especially if the draggable component is small.

**Setup:** Import `DragAndDropProvider`, `useDraggable`, `useDroppable`, and `DragEndEvent` from `@fifth-door/loom-client`.

```tsx
import type { DragEndEvent } from "@fifth-door/loom-client";
import {
  DragAndDropProvider,
  GameShell,
  useAction,
  useDraggable,
  useDroppable,
} from "@fifth-door/loom-client";
import React from "react";

function DraggablePiece({ id, disabled, children }: {
  id: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  const { ref } = useDraggable({ id, disabled });
  return (
    <div ref={ref} className={disabled ? "" : "cursor-grab active:cursor-grabbing"}>
      {children}
    </div>
  );
}

function DropCell({ id, disabled, children }: {
  id: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  const { ref, isDropTarget } = useDroppable({ id, disabled });
  return (
    <div ref={ref} className={isDropTarget ? "ring-2 ring-game-accent" : ""}>
      {children}
    </div>
  );
}

function GameClient() {
  const action = useAction();

  const handleDragEnd = React.useCallback(
    async (event: DragEndEvent) => {
      if (event.canceled) return;
      const { source, target } = event.operation;
      if (!source || !target) return;
      await action("place", {
        pieceId: String(source.id),
        targetId: String(target.id),
      });
    },
    [action],
  );

  return (
    <DragAndDropProvider onDragEnd={handleDragEnd}>
      <GameShell ...>...</GameShell>
    </DragAndDropProvider>
  );
}
```

- **`DragAndDropProvider`** wraps `@dnd-kit/react`'s `DragDropProvider`.
- **`useDraggable`** defaults to `feedback: "move"` (element follows pointer). Override with `feedback: "default"` for clone behavior (e.g., cards staying in a hand while a ghost drags).
- **`disabled` prop** on both hooks gates interactivity. Only pieces the player can move should be draggable; only valid targets should be droppable.
- **`isDropTarget`** from `useDroppable` — use for visual feedback (highlight, ring, scale) when a piece hovers over a valid target.
- **`DragEndEvent`** — type for the `onDragEnd` callback. `event.operation` has `source` and `target` with `id` properties matching what you passed to `useDraggable`/`useDroppable`.

## How game assets work

Declare assets in `manifest.assets`. The platform generates images and resolves sounds before the game starts.

### Sound prefabs

Use `assets.sets` with `Prefabs` constants to include bundled sound libraries:

```typescript
import { Prefabs } from "@fifth-door/loom";

manifest: {
  assets: {
    sets: [Prefabs.SOUNDS_BOARD, Prefabs.SOUNDS_GAME_END],
  },
}
```

See `Prefabs.ts` in the SDK for all available sets and their sound slugs. Play sounds via `services.events.playSound("chime")`.

### Custom images

Declare custom images in `assets.images` as a **keyed object** (not an array). Each key is the asset slug, each value has a `description` that drives AI image generation:

```typescript
manifest: {
  assets: {
    sets: [Prefabs.SOUNDS_POINTS],
    images: {
      "mole": { description: "Cute cartoon mole popping out of a hole" },
      "mole-whacked": { description: "Dazed mole with stars, just got bonked" },
      "dirt-hole": { description: "Cartoon dirt mound with a dark hole opening" },
    },
  },
}
```

### Rendering images on the client

Use `useAsset()` to resolve asset IDs to URLs, and the `Image` component to render them. `Image` renders as a styled `<div>` with `backgroundImage` and has `pointer-events-none` built in, so interactive elements layered on top always receive clicks. Never use raw `<img>` tags for game assets — always use `Image`.

```tsx
import { Image, useAsset } from "@fifth-door/loom-client";

function Mole({ whacked }: { whacked: boolean }) {
  const getAsset = useAsset();
  const imgUrl = getAsset(whacked ? "mole-whacked" : "mole");

  if (!imgUrl) return <div className="w-16 h-16 bg-game-surface animate-pulse rounded" />;
  return <Image src={imgUrl} className="w-16 h-16" />;
}
```

### Playing cards

Use `Prefabs.STANDARD_PLAYING_CARDS` for card games. Asset IDs follow `{rank}-{suit}` (e.g., `a-hearts`, `10-spades`, `j-clubs`). The `Card` component from `@fifth-door/loom-client` handles rendering automatically.

## How to give player feedback

**Every action deserves a visible response.** Silent state changes feel broken. Use multiple channels together:

| Event            | Feedback pattern                                                 |
| ---------------- | ---------------------------------------------------------------- |
| Correct/success  | Toast (success) + animation (pulse) + sound (chime)              |
| Wrong/failure    | Toast (error) + animation (shake) + sound (buzz)                 |
| Win              | Toast (success) + celebration + sound (win-fanfare)              |
| Loss             | Toast with outcome + reveal what was missed + sound (lose-sound) |
| Card/piece moved | Animation on target + optional sound                             |

```typescript
services.events.toast({ message: "Correct!", type: "success" });
services.events.animate(targetId, "pulse");
services.events.playSound("chime");
```

### When to use sounds

Use sounds **periodically** at meaningful moments — not every click:

| Event          | Sound         |
| -------------- | ------------- |
| Correct answer | `chime`       |
| Wrong answer   | `buzz`        |
| Game win       | `win-fanfare` |
| Game loss      | `lose-sound`  |
| Card played    | `card-place`  |
| Reveal         | `card-flip`   |

**Declare in manifest:**

```typescript
manifest: {
  assets: {
    sets: [Prefabs.SOUNDS_QUIZ],
  }
}
```

## How to end a game

**Every game MUST have complete termination paths.**

Return `complete: true` with `results` from any handler:

```typescript
return {
  state,
  complete: true,
  results: [
    { playerId: winnerId, outcome: "win", score: 100 },
    { playerId: loserId, outcome: "loss", score: 50 }
  ]
};
```

### PlayerResult outcomes

| Game type                | Win condition   | Outcome                 |
| ------------------------ | --------------- | ----------------------- |
| Competitive (2+ players) | One player wins | `"win"` / `"loss"`      |
| Competitive (tie)        | Board full      | `"draw"`                |
| Solo (pass/fail)         | Achieved goal   | `"win"` / `"loss"`      |
| Solo (score-based)       | Finished        | `"complete"` with score |

### Framework behavior on completion

When `complete: true`:

1. Actions are ignored
2. `isComplete: true` in client state
3. The platform renders a game-over screen (victory/defeat overlay, scores, leaderboard, play again). **Do NOT build your own game-over screen, results overlay, or "game over" banner.** The framework handles this entirely.

**What the client SHOULD do when `isComplete`:**

- Hide interactive elements that no longer make sense (keyboards, submit buttons)
- Reveal hidden information (secret word, correct answers, solution)
- Freeze timers

**What the client should NOT do:**

- Render a "Game Over", "Victory", or "You Win/Lose" overlay or banner
- Show a results summary or scoreboard
- Add a "Play Again" button

### Timer-based games

For games with time pressure or speed scoring, store the start timestamp as `timerStartedAt` in state:

```typescript
// In setup or onEnter
state.timerStartedAt = await services.date.now();

// In onAction — check if time is up
const now = await services.date.now();
const elapsed = getElapsedSeconds(state.timerStartedAt, now);
if (elapsed >= state.timerDurationSeconds) {
  return { state, complete: true, results: [{ playerId, outcome: "complete", score }] };
}
```

**The field must be named `timerStartedAt`.** The platform automatically reads this from game state at match end to compute elapsed time for the leaderboard.

Send `timerStartedAt` (and duration) to the client via `clientState` so it can render a timer. Use `getElapsedSeconds` from the SDK for server-side time checks.

**Client:** Use the `Timer` component from `@fifth-door/loom-client` to display time.

```tsx
// Compute elapsed from server timestamp (memoize on timerStartedAt)
const elapsed = React.useMemo(
  () => timerStartedAt ? Math.floor((Date.now() - timerStartedAt) / 1000) : 0,
  [timerStartedAt],
);

// Count-up (elapsed time) — for speed scoring
<Timer elapsed={elapsed} direction="up" />

// Frozen — for "your time was X" at game end
<Timer elapsed={finalElapsed} direction="frozen" />

// Countdown — for time-pressure games
<Timer elapsed={elapsed} direction="down" limit={240} onComplete={() => action("endGame")} />
```

In countdown mode, `Timer` adds `text-game-error animate-pulse` when time is low (configurable via `lowWarningSeconds`, default 30). Pass `className` to adjust size/weight.

### How to handle player resignation

**Reveal answers on failure so players learn.** When a player loses or resigns, show what they missed.

Implement optional `onResign` in `GameRuntime`:

```typescript
runtime: {
  onResign: async (services, state, playerId) => {
    services.events.toast({ message: `Answer: ${state.secretWord}`, type: "info" });
    return { state, complete: true, results: [{ playerId, outcome: "quit" }] };
  },
}
```

Default: resigning player gets `"quit"`, others get `"win"`.

## Client styling

Game clients use `@fifth-door/loom-client` which provides a complete token-based design system with standard defaults. All colors route through `--game-*` CSS custom properties.

### Customizing colors

Create `client/styles.css` and override only the tokens you need:

```css
:root {
  --game-primary: #22c55e; /* dominant color: board, header */
  --game-secondary: #f0fdf4; /* secondary surface */
  --game-interactive: #f59e0b; /* buttons, tappable elements */
}
```

### Game concept colors

For colors that represent game domain concepts (piece colors, suit colors, board zones), define named tokens in `client/styles.css`:

```css
@theme inline {
  --color-game-x-color: var(--game-x-color);
  --color-game-o-color: var(--game-o-color);
}

:root {
  --game-x-color: #dc2626;
  --game-o-color: #2563eb;
}
```

Only add `@theme inline` entries for genuinely new tokens. Standard tokens are already registered.

### Token rules

- **Never use Tailwind palette classes for semantic states.** Use `bg-game-error`, not `bg-red-600`. This ensures consistency when themes or users change colors.
- **Active/pressed states**: use the `*-active` variant — `active:bg-game-error-active`, not `active:bg-red-700`.
- **Game concept colors are always fixed.** A tic-tac-toe X is always red regardless of theme; define it as `--game-x-color: #dc2626` and it stays that color.
- **Tailwind palette classes are fine for layout and spacing** (`flex`, `gap-2`, `rounded-lg`). Only avoid them for color values that should respond to themes.

## How to add tutorial hints

Tutorial hints guide new players through the game UI. The framework displays a spotlight overlay highlighting each element with explanatory text.

**Client setup:**

1. Import `useTutorialHints` from `@fifth-door/loom-client`
2. Define hints as a constant array with `id` and `hint` text
3. Add matching `id` attributes to target elements (prefix with `tutorial-`)
4. Call `useTutorialHints` once at the top level of your game component

```tsx
import { GameShell, useTutorialHints } from "@fifth-door/loom-client";

const TUTORIAL_HINTS = [
  { id: "tutorial-board", hint: "This is the game board. Tap a cell to place your mark." },
  { id: "tutorial-score", hint: "Your score appears here." }
];

function GameClient() {
  useTutorialHints(TUTORIAL_HINTS);

  return (
    <GameShell>
      <div id="tutorial-board" className="grid grid-cols-3">
        {/* board cells */}
      </div>
      <div id="tutorial-score">{score}</div>
    </GameShell>
  );
}
```

**Hint order:** Hints display in array order. Put them in logical order of gameplay.

**ID convention:** Always prefix tutorial element IDs with `tutorial-` (e.g., `tutorial-board`, `tutorial-hand`, `tutorial-submit`). This makes tutorial targets easy to identify.

**What to explain:** Focus on interactive elements and game-specific concepts. Skip obvious UI (close buttons, navigation). 2-3 hints is usually enough — don't over-explain.
