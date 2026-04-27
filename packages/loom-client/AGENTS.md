# Loom Client

React primitives for Loom games. This package is **game-only** — it is compiled into game iframes and has no relationship to the Fifth Door web application UI.

## Purpose

`@fifth-door/loom-client` is a presentation-layer toolkit for generated game UIs:

- Layout shell and game-state hooks
- UI primitives (cards, layouts, turn indicators, buttons)
- The base design system (`styles.css`) all games inherit

## Token System

All color decisions route through `--game-*` CSS custom properties. No Tailwind palette classes, no hardcoded hex values.

### Token categories

### Fifth Door Game Palette

Use these hex values for `--game-primary`, `--game-header`, and game concept tokens. They are designed to work together and match the Fifth Door visual identity.

| Name | Hex | | Name | Hex |
|---|---|---|---|---|
| forest | `#074030` | | teal | `#0d9488` |
| blue | `#1857fa` | | sky | `#0284c7` |
| orange | `#ec5027` | | lime | `#65a30d` |
| amber | `#f59e00` | | rose | `#e11d48` |
| violet | `#5211dc` | | indigo | `#4338ca` |
| green | `#31ad49` | | gray | `#666666` |
| crimson | `#db3553` | | pink | `#d946a8` |

**Always use hex values** (e.g. `#5211dc`) — not CSS color functions. The hex value is extracted from the compiled CSS to set the host header bar color.

### Header color

`--game-header` controls the header bar color (status bar, header background, victory screen). It is **not** a Tailwind token — set it in `:root` only.

By default the header bar uses `--game-primary`. Set `--game-header` explicitly whenever you want the header bar to use a different color — which is common.

**How to choose:** The header color should feel thematically right for the game or complement its palette well. It doesn't need to match anything specific inside the game — think of it as the game's brand accent as seen from the outside. Some examples of good reasoning:

- A word game with a white/neutral board → header in a strong palette color that establishes the game's identity (`#1857fa`, `#5211dc`, etc.)
- A bakery puzzle with pastel in-game colors → header in a complementary pink (`#d946a8`) that feels on-brand without clashing
- A strategy game where orange is the dominant piece/UI color → header in orange (`#ec5027`) so the whole experience feels unified
- A game where `--game-primary` is light, near-black, or low contrast → header must be set explicitly to a readable color

```css
:root {
  --game-primary: #f5f5f4; /* light surface */
  --game-header: #5211dc;  /* violet header — establishes identity */
}
```

Both should be hex values from the palette above.

**Semantic tokens** — encode game state meaning. Always use these for anything the player must learn or rely on:

| Token | Role |
|---|---|
| `--game-background` | Page/canvas background (white default); keyboard keys match this |
| `--game-primary` | Game identity color — key surfaces, board backgrounds, header fallback |
| `--game-button` | Derived: `var(--game-header)`. Button default variant uses this — matches the header bar for a consistent branded shell. |
| `--game-secondary` | Neutral secondary surface — card backs, zone backgrounds, secondary buttons |
| `--game-accent` | Accent / secondary brand color |
| `--game-interactive` | Saturated affordance accent for borders and rings — selection rings, focus indicators, tap cues. Not for button fills. |
| `--game-interactive-active` | Pressed/active state of interactive affordances |
| `--game-success` / `--game-success-active` | Correct / positive outcomes |
| `--game-error` / `--game-error-active` | Wrong / negative outcomes |
| `--game-warning` / `--game-warning-active` | Caution states |
| `--game-border` | Borders and dividers |
| `--game-disabled` | Inactive / unavailable elements |
| `--game-focus` | Keyboard focus rings |
| `--game-highlight` | Subtle tinted background — soft-emphasis buttons, lit/active areas, a lighter shade of the game's palette |
| `--game-text` | Primary text |
| `--game-text-muted` | Secondary / supporting text |
| `--game-text-on-primary` | Text on primary-colored backgrounds (buttons, header) |
| `--game-contrast` | Light text for dark surfaces (`#fafafa`) |

### Text/background pairing rules

**CRITICAL:** When rendering text on colored backgrounds, use the correct text token:

| Background | Text class | Why |
|------------|------------|-----|
| `bg-game-background` (white) | `text-game-text` or `text-game-text-muted` | Dark text on light surface |
| `bg-game-primary` | `text-game-contrast` | Light text on dark brand surface |
| `bg-game-secondary` | `text-game-text` | Dark text on neutral surface |
| `bg-game-success/error/warning` | `text-game-contrast` | Light text on colored surface |

**Never use `text-game-text` or `text-game-text-muted` on dark backgrounds** — they are dark colors designed for light surfaces. Use `text-game-contrast` instead.

```tsx
// ❌ WRONG — dark text on dark background = unreadable
<div className="bg-game-primary">
  <span className="text-game-text-muted">Your Turn!</span>
</div>

// ✅ CORRECT — light text on dark background
<div className="bg-game-primary">
  <span className="text-game-contrast">Your Turn!</span>
</div>
```

**Derived sub-tokens** — cascade automatically from their semantic parent. Override only to fine-tune:

- `--toast-success-bg`, `--toast-success-text`, `--toast-success-border` → derived from `--game-success`
- Same for `error` and `info` toast variants

### Token layering

```
loom-client/styles.css          ← always loaded as base (standard defaults)
game client/styles.css          ← optional: per-game overrides + game-specific tokens
```

The base `styles.css` defines the standard Fifth Door palette as defaults. No `client/styles.css` is needed if the game works with those defaults.

### Game-specific concept tokens

For colors that represent game domain concepts (piece colors, suit colors, board zones), define named tokens in the game's `styles.css`:

```css
@theme inline {
  --color-game-suit-red: var(--game-suit-red);
  --color-game-suit-black: var(--game-suit-black);
}

:root {
  --game-suit-red: #dc2626;
  --game-suit-black: #171717;
}
```

Only register `@theme inline` entries for tokens that are genuinely new — existing standard tokens are already registered by the base.

## Button Component

The `Button` component supports these variants:

| Variant | Use case |
|---------|----------|
| `default` | Primary actions (uses `--game-button` color) |
| `destructive` | Dangerous actions (delete, quit) |
| `outline` | Secondary actions with border |
| `secondary` | Lower-emphasis actions |
| `ghost` | Minimal visual weight |
| `link` | Text-style link appearance |

```tsx
<Button>Submit</Button>                           {/* default */}
<Button variant="outline">Cancel</Button>
<Button variant="destructive">Resign</Button>
<Button variant="secondary">Skip</Button>
```

Sizes: `default`, `sm`, `lg`, `icon`.

## Design Principles

- **Game-only.** Every component in this package speaks `--game-*`. No shadcn tokens, no brand tokens, no raw Tailwind palette classes.
- **Semantic colors cascade.** Overriding `--game-success` automatically updates success toasts, success borders, and any component that uses it. Internal consistency is enforced by the token system.
- **Semantic vs. decorative.** Colors that carry game-state meaning (playable, error, active, disabled) must use semantic tokens. Colors that are purely aesthetic (piece art, board texture) are game-specific and belong in the game's own `styles.css`.
- Keep server state authoritative; treat client logic as presentation + interaction intent.
- Favor immediate tactile feedback for user actions (tap/hover/press affordances).
- Prefer subtle, state-driven motion over decorative animation.
- Use motion to clarify changes in game state (placement, reveal, turn changes, completion).

## Animation Guidance

- Framer Motion is the default animation tool in this package.
- Keep transitions short and readable (roughly 150–400ms for most interactions).
- Animate meaningful deltas (enter/exit, state swap, placement), not static UI.
- Prefer spring/tween defaults unless a specific interaction needs custom timing.
- Avoid long chains, infinite loops, or high-motion effects that distract from gameplay.

## GameShell Automatic Behaviors

`GameShell` handles common overlays automatically:

- **Toasts** — Rendered by default when server calls `services.events.toast()`. Pass `showToasts={false}` to disable and render custom `<Toast />`.

**Game-over screens are owned by the platform, not the game.** The host renders a victory/defeat overlay with scores, leaderboard, and play-again controls. Games must NOT render their own game-over screen, results overlay, or "Game Over" banner. When `isComplete` is true, games should only adjust their existing UI (hide interactive elements, reveal answers).

## Loading Overlay for Server-Side Operations

Use `<LoadingOverlay>` to show a loading indicator while the server processes an action that involves a long-running operation (LLM call, content generation, etc.).

```tsx
import { LoadingOverlay } from "@fifth-door/loom-client";

// Basic usage
<LoadingOverlay visible={isSubmitting} message="Judging your answer..." />

// With icon and contextual content
<LoadingOverlay visible={isSubmitting} message="Preparing next round..." icon="lightbulb">
  <span className="text-game-contrast/80 text-sm">You invested $100K in TechCorp</span>
</LoadingOverlay>
```

**Props:** `visible` (boolean), `message` (string), optional `icon` (IconKey above the spinner), optional `children` (ReactNode below the message).

### How it works: isSubmitting pattern

The server processes `onAction` → phase transitions → `onEnter` as a single atomic operation. The client receives one state update after the entire chain completes. The client can show a single loading state for the full duration.

**1. Zustand store** — add `isSubmitting` with sync-based reset:

```typescript
interface MyStore {
  state: MyClientState;
  isSubmitting: boolean;
  sync: (state: MyClientState, viewerId: number, isComplete: boolean) => void;
  setSubmitting: (value: boolean) => void;
}

export const useMyStore = create<MyStore>((set) => ({
  state: INITIAL_STATE,
  isSubmitting: false,
  sync: (state, viewerId, isComplete) =>
    set({ state, viewerId, isComplete, isSubmitting: false }),
  setSubmitting: (value) => set({ isSubmitting: value }),
}));
```

**2. Set flag before dispatching:**

```tsx
function SubmitButton() {
  const action = useAction();
  const setSubmitting = useMyStore((s) => s.setSubmitting);

  function handleClick() {
    setSubmitting(true);
    action("submit_answer", { answer });
  }

  return <Button onClick={handleClick}>Submit</Button>;
}
```

**3. Render the overlay:**

```tsx
<GameShell>
  <GameContent />
  <LoadingOverlay visible={isSubmitting} message="Checking your answer..." />
</GameShell>
```

The overlay appears instantly on button click and disappears when the server responds.

**Example game:** survey-says-react

## Interaction Design

- Interactive elements should look interactive through visual treatment (depth, contrast, press feedback) — not through instructional text like "(tap for info)".
- When the same interaction appears in multiple contexts (e.g., tappable items in a list), use the same visual treatment everywhere. Consistency teaches players one pattern, not many.
- For dismissible overlays (info panels, confirmation dialogs, settings), use the `Modal` component.

## Header and Layout

- `GameShell`'s `headerContent` prop accepts arbitrary React nodes. Use it for persistent run-level info (round count, currency, game mode).
- Games render in a constrained mobile viewport. Vertical space is the primary constraint — prefer compact spacing, avoid decorative headers, and size interactive elements to fit their container without wrapping.
- The primary interaction surface should be visible without scrolling when possible.

### Viewport fitting

`GameShell` automatically scales content that slightly overflows the viewport (up to ~25% overflow). Games don't need to handle small-screen fitting manually — just use `h-full` and let the shell handle it.

**Explicit scrolling** — only add `overflow-y-auto` when the game has content that genuinely can't scale (dense text, long lists). This opts out of auto-scaling for that container.

```tsx
<GameShell>
  <div className="h-full overflow-y-auto p-4">
    <CardGrid /> {/* scrolls if cards don't fit */}
  </div>
</GameShell>
```

### Pinned bottom controls

Pin action buttons with `shrink-0` and let the middle content scroll:

```tsx
<GameShell>
  <div className="flex flex-col h-full">
    <div className="flex-1 min-h-0 overflow-y-auto">
      {/* scrollable content */}
    </div>
    <div className="shrink-0 px-3 pb-3">
      <ActionButtons /> {/* always visible */}
    </div>
  </div>
</GameShell>
```

Use `h-full` (not `min-h-full`) — the pinned footer needs a fixed-height container.

## Multiplayer games: showing players

**If `maxPlayers > 1`, show player avatars so users know who they're playing with and whose turn it is.**

### Standard approach: AvatarBar

For most games, render `AvatarBar` below the header:

```tsx
import { AvatarBar, GameShell, type PlayerDisplay } from "@fifth-door/loom-client";

const displayPlayers: PlayerDisplay[] = state.players.map((player) => ({
  playerId: player.playerId,
  username: player.username,
  active: player.playerId === state.currentPlayer,
  primaryStat: { label: "Score", value: player.score }
}));

<GameShell>
  <AvatarBar players={displayPlayers} />
  {/* game content */}
</GameShell>;
```

### Custom layouts: Avatar

For games with spatial player positioning (poker tables, board games with seats), use `Avatar` directly:

```tsx
import { Avatar, GameShell, type PlayerDisplay } from "@fifth-door/loom-client";

// Position avatars around a table, on a board, etc.
<Avatar player={playerDisplay} size="lg" />
```

**The `active` property patterns:**

- Turn-based: `active: p.playerId === state.currentPlayer`
- Simultaneous: `active: !hasSubmitted(state, p.playerId)` or `active: true` for all
- Czar/judge: highlight the czar during judging, others during submission

**`active` IS the turn indicator.** The gold ring around the avatar is immediately visible and universally understood. Don't add "Player's turn" text anywhere — the ring is sufficient.

### Per-player stats

**Per-player values belong in player stats, not header.** Scores, card counts, health, round wins — anything that varies by player — uses `primaryStat` and `secondaryStats` in the `PlayerDisplay`. Header is reserved for global game state only.

**`primaryStat`** is the most important per-player value. It appears next to the avatar and as a hero element in the stats drawer.

**`secondaryStats`** are supplemental values shown in the stats drawer. Do not duplicate `primaryStat` in `secondaryStats`.

```tsx
const displayPlayers: PlayerDisplay[] = state.players.map((player) => ({
  playerId: player.playerId,
  username: player.username,
  active: player.playerId === state.currentPlayer,
  primaryStat: { icon: "trophy", label: "Score", value: player.score },
  secondaryStats: [{ label: "Cards", value: player.cardCount }]
}));
```

## Multiplayer games: showing players

**If `maxPlayers > 1`, show player avatars so users know who they're playing with and whose turn it is.**

### Standard approach: AvatarBar

For most games, render `AvatarBar` below the header:

```tsx
import { AvatarBar, GameShell, type PlayerDisplay } from "@fifth-door/loom-client";

const displayPlayers: PlayerDisplay[] = state.players.map((player) => ({
  playerId: player.playerId,
  username: player.username,
  active: player.playerId === state.currentPlayer,
  primaryStat: { label: "Score", value: player.score }
}));

<GameShell>
  <AvatarBar players={displayPlayers} />
  {/* game content */}
</GameShell>;
```

### Custom layouts: Avatar

For games with spatial player positioning (poker tables, board games with seats), use `Avatar` directly:

```tsx
import { Avatar, GameShell, type PlayerDisplay } from "@fifth-door/loom-client";

// Position avatars around a table, on a board, etc.
<Avatar player={playerDisplay} size="lg" />
```

**The `active` property patterns:**

- Turn-based: `active: p.playerId === state.currentPlayer`
- Simultaneous: `active: !hasSubmitted(state, p.playerId)` or `active: true` for all
- Czar/judge: highlight the czar during judging, others during submission

When using `active` for turn indication, don't add redundant "Player's turn" text — the ring is sufficient.

**`primaryStat`** — the most important per-player value. Appears next to the avatar and as a hero element in the stats drawer.

**`secondaryStats`** — supplemental values shown in the stats drawer. Don't duplicate `primaryStat` here.

```tsx
const displayPlayers: PlayerDisplay[] = state.players.map((player) => ({
  playerId: player.playerId,
  username: player.username,
  active: player.playerId === state.currentPlayer,
  primaryStat: { icon: "trophy", label: "Score", value: player.score },
  secondaryStats: [{ label: "Cards", value: player.cardCount }]
}));
```

## Real-time client interactions

Some games need the client to react to time-sensitive events scheduled by the server — things appearing for a limited duration, countdown-driven reveals, reaction windows, or speed rounds. These are fundamentally different from turn-based interactions where the client waits for player input.

**The architectural challenge:** The server is authoritative over game state and timestamps, but the client must drive real-time visuals and report time-based outcomes (e.g. "player didn't respond in time"). This creates a client-server timing gap — the client derives visibility from `Date.now()` against server timestamps, but React closures, render lag, and clock drift make raw `setTimeout`/`useEffect` patterns fragile.

**When a game needs real-time elements** — targets/interactables that appear and disappear, reaction windows, timed reveals, speed rounds, pop-up entities — use `useTimedWindow` instead of manual timer logic.

**Server pattern:** Store a timestamp and duration in state. Use a monotonic ID to distinguish instances.

```typescript
// state.ts
targetAppearedAt: number | null = null;
targetDurationMs = 1500;
targetId = 0;

// phases.ts — scheduling a new timed event
const now = await services.date.now();
state.targetId++;
state.targetAppearedAt = now + 300;
state.targetDurationMs = getTargetDuration(elapsedSecs);
```

**Client pattern:**

```tsx
const { isActive, progress } = useTimedWindow({
  startAt: state.targetAppearedAt,
  durationMs: state.targetDurationMs,
  instanceId: state.targetId,
  onExpire: () => action("target_missed", { targetId: state.targetId }),
});

// Use isActive for rendering AND for gating player interactions
{isActive && <Target opacity={1 - progress} />}
```

`useTimedWindow` handles polling, clock drift grace periods, stale closure safety, instance deduplication, and automatic cleanup on game completion. Always gate interaction handlers on `isActive` — clicks during exit animations should be ignored.

**Server-side validation:** Always validate `instanceId` in `onAction` to reject stale reports:

```typescript
if (action.data.targetId !== state.targetId) return { state };
```

See `whack-a-mole` for a complete example.

## Reuse and Extend — Don't Rebuild

**Before building any UI component**, read the package entry point (`index.ts`) to see what's already exported. The infrastructure layer (GameShell, hooks, toasts) is battle-tested and should always be used. Game object components (Card, Fan) are good starting points but can be extended or replaced when the game's visual design calls for it.

```tsx
// ✅ CORRECT: Wrap Card with custom content
function WordCard({ word, isHeader, ...props }: WordCardProps) {
  return (
    <Card
      front={
        <div className={cn("flex items-center justify-center h-full rounded-md", isHeader ? "bg-game-primary text-game-contrast" : "bg-game-secondary")}>
          <span className="text-sm font-semibold">{word}</span>
        </div>
      }
      back={<CardFallback />}
      {...props}
    />
  );
}

// ❌ WRONG: Rebuilding Card from scratch with hardcoded sizes
function WordCard({ word, isPlayable, onClick }) {
  return (
    <motion.div
      style={{ width: 72, height: 100 }}
      className="rounded-lg border-3 flex items-center justify-center bg-yellow-400"
      onClick={onClick}
    >
      <span>{word}</span>
    </motion.div>
  );
}
```
