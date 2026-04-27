# Loom Events

Wire protocol types for game and infrastructure events. This package exists because event types need to be shared across runtimes that don't share a TypeScript context.

## Why This Exists

The Deno worker implements `EventService` locally (fire-and-forget accumulation), constructing `GameEvent` objects directly. These events flow to the orchestrator, API, and web client. Without shared types, the worker and consumers could drift — the discriminated union catches mismatches at compile time.

Other services (LLM, content, random) are proxied via IPC, so their types only need to match at the proxy boundary. Events are the exception because they're constructed in the worker and consumed everywhere else.

## What's Here

**Game events** — Emitted by games via `EventService`:
- `sound_effect`, `toast`, `animate`, `match_log`, `match_complete`

**Infrastructure events** — Emitted by the platform (orchestrator, API):
- `state_update`, `chat_message`, `action_progress`, `game_start`, `player_action_executed`, `player_turn_start`, `snapshot_revert`, `modification_requested`, `bot_cap_reached`

**Wire types:**
- `GameEvent` — Discriminated union of game events
- `InfrastructureEvent` — Discriminated union of infrastructure events
- `MatchChannelEvent` — `GameEvent | InfrastructureEvent` (before adding match metadata)
- `MatchEvent` — `MatchChannelEvent & { matchId, timestamp }`
- `EventBase<T>` — Base shape with `type` and optional `targetPlayerIds`

## Adding Events

1. Add the data interface (e.g., `NewEventData`)
2. Add to the appropriate union (`GameEvent` or `InfrastructureEvent`)
3. Export from `index.ts`
4. Update consumers that switch on event type
