# Loom App UI

Game browsing, studio, and gameplay UI. Contains both user-facing components (game player, discovery) and internal tooling (studio, content editors).

## Game Player Architecture

The game player stack renders playable games on the web app:

```
useMatchLifecycle (hook)
└── GamePlayer.tsx
    │
    ├── PhoneFrame.tsx     — Desktop phone bezel (scaling, browser chrome)
    └── ReactGameRenderer.tsx (IframeReactGameRenderer)
        └── Sandboxed iframe with game bundle via postMessage
```

**`useMatchLifecycle`** (`hooks/useMatchLifecycle.ts`) — Match state machine. Phases: `idle` → `starting` → `playing` (with `isGameComplete` overlay). Manages match creation, state loading (via `matchStateStore`), SSE subscription (via `useMatchUpdates`), action/input execution, and player switching. Accepts a `startMatchFn` callback for match creation.

**`GamePlayer`** — Unified game shell supporting two modes:

- Default (no `studioConfig`) — Shows start screen, restart returns to idle, updates URL, sets header color
- Studio mode (`studioConfig` provided) — Auto-starts matches, restart starts new match immediately, studio toolbar with device/color/inspect controls, agent testing overlay, bundle refresh support

**`PhoneFrame`** — Pure presentational phone bezel. Scales content to fit container, renders optional browser chrome (Safari/Chrome).

**`IframeReactGameRenderer`** — Loads compiled game bundle into a sandboxed iframe via `postMessage`. Bundle is fetched by game slug; viewer identity and game state flow separately via `STATE_UPDATE` messages.

### Where things live

- `hooks/useMatchLifecycle.ts` — Shared match lifecycle hook
- `hooks/useMatchUpdates.ts` — SSE subscription for match state
- `stores/matchStateStore.ts` — Zustand store for game state (bridge between SSE and renderer)
- `lib/react-game-protocol.ts` — PostMessage protocol between host and iframe
- `loom-app/ReactGameRenderer.tsx` — Iframe game renderer
- `loom-app/PhoneFrame.tsx` — Desktop phone bezel
- `loom-app/PreMatchScreens.tsx` — Start, loading, error, lobby screens

## Component Guidelines

Use existing UI primitives from `@/components/ui/*` (Button, Card, Select, etc.) for standard elements.

For app-specific patterns, use primitives from `./primitives.tsx`:

- `ToggleButton` — Pill-style selection (player switcher, game selector)
- `SelectButton` — Full-width list selection (scenario list, sidebar items)
- `TabButton` — Tab-style toggle for view mode switching
- `SectionLabel` — Small uppercase section headers

Extract repeated UI patterns into named components.

## Mobile/Desktop Pattern

Most modes follow this pattern:

- Check `useIsMobile()` hook
- Mobile: Wrap content in `MobileAppShell`
- Desktop: Render directly or with sidebar

The `MobileAppShell` provides:

- Status bar with dynamic header color
- Header with title and actions
- Navigation sheet integration
