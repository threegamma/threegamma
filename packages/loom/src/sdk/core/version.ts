/**
 * Loom SDK version.
 * Bump this when making SDK changes that affect game compatibility.
 */
export const LOOM_SDK_VERSION = "0.11.0";

export interface ChangelogEntry {
  version: string;
  type: "breaking" | "minor" | "patch";
  changes: string[];
  migration?: string;
}

export const LOOM_SDK_CHANGELOG: ChangelogEntry[] = [
  {
    version: "0.11.0",
    type: "breaking",
    changes: [
      "Replaced `createPhaseFactory` and `createActionFactory` with a single `createGameFactories<TState, TAction>()` that returns `{ phase, action, helper }`. Destructure once after the game types are in scope and use `phase(...)`, `action(...)`, and `helper(...)` throughout `server/phases.ts` and `server/helpers.ts`.",
      "New `helper(...)` factory standardizes service-aware helpers with a `(services, state, ...args)` signature. Replaces brittle `services: Parameters<typeof phases.x.onAction>[0]` extraction, which breaks whenever a phase omits `onAction`.",
      "`Phase<>`, `AvailableAction<>`, and `ServiceContext<>` shapes are unchanged.",
    ],
    migration: `Replace the two old factories with one:

\`\`\`ts
// Before
const phase = createPhaseFactory<MyState, MyAction>();
const action = createActionFactory<MyAction>();

// After
const { phase, action, helper } = createGameFactories<MyState, MyAction>();
\`\`\`

For helpers that need services, drop the manual \`ServiceContext<MyState>\` annotation (or any \`Parameters<typeof phases.x.onAction>[0]\` shortcut) and wrap the function with \`helper\`:

\`\`\`ts
// Before
async function maybeEvent(services: ServiceContext<MyState>, state: MyState) { ... }

// After
const maybeEvent = helper(async (services, state) => { ... });
\`\`\``,
  },
  {
    version: "0.10.0",
    type: "minor",
    changes: [
      "Added `createPhaseFactory<TState, TAction>()` and `createActionFactory<TAction>()` helpers (superseded by `createGameFactories` in v0.11.0).",
    ],
    migration: `Skip directly to v0.11.0's \`createGameFactories\` — \`createPhaseFactory\` and \`createActionFactory\` were removed in that release.`,
  },
  {
    version: "0.9.0",
    type: "minor",
    changes: [
      "`runtime.clientState` now receives `services` as its final argument and may return a `Promise`. Use it to refresh world-derived view data (leaderboards, daily content, today's season config) directly from services on every render — no need to persist that data into game state. Mutations made inside `clientState` are not persisted; treat `services` as read-only.",
    ],
    migration: `Existing sync \`clientState\` definitions keep working unchanged thanks to callback parameter contravariance — \`services\` is a new optional last argument. To use it, declare \`clientState: async (state, viewerId, isComplete, phase, services) => { ... }\` and read from \`services.content\` / repositories at render time instead of caching that data inside \`state\`. Do not emit events, write player content, or call the LLM from \`clientState\`; it runs on every poll, including bot polls and per-recipient broadcasts.`,
  },
  {
    version: "0.8.0",
    type: "breaking",
    changes: [
      "`GameEvent` is a discriminated union: each event has `type`, typed `data`, and optional `targetPlayerIds` (replaces top-level `playerId` on wire payloads and `log(..., visibleTo)` → `log(..., targetPlayerIds)`).",
      "`ToastOptions` / `SoundOptions` / `AnimateOptions` use `targetPlayerIds` instead of `playerId` where targeting was needed.",
      "New `platform` field on `LoomContextValue` — provides host identity (`reddit` | `web`) and optional platform-specific capabilities (e.g. `createPost`).",
      "New `usePlatform()` hook in `@fifth-door/loom-client` for accessing platform context.",
    ],
    migration: `Update targeted feedback:
- \`services.events.log(msg, [a,b])\` — second arg is still "only these players" (now named targetPlayerIds in types).
- \`services.events.toast({ ..., playerId: x })\` → \`targetPlayerIds: [x]\`.
- \`services.events.playSound(slug, { playerId: x })\` → \`targetPlayerIds: [x]\`.
- Custom \`emit()\` events: set \`targetPlayerIds\` on the event object.`,
  },
  {
    version: "0.7.0",
    type: "breaking",
    changes: [
      "`GameShell` no longer accepts a `players` prop. Games must render `<AvatarBar players={...} />` explicitly as a child.",
      "`AvatarCircle` removed. Use `Avatar` component instead.",
      "`PlayerDisplay` interface: `username` and `active` are now required (were optional).",
      "New `Avatar` component with `size` prop (`sm`, `md`, `lg`) and tap-to-view support.",
      "New `getUsernameInitials(username)` utility exported from `@fifth-door/loom`.",
    ],
    migration: `Update game clients:
- Remove \`players\` prop from \`<GameShell>\`
- Add \`<AvatarBar players={displayPlayers} />\` as first child inside \`GameShell\`
- Replace \`AvatarCircle\` imports with \`Avatar\`
- Ensure \`PlayerDisplay\` objects provide \`username\` and \`active\` fields`,
  },
  {
    version: "0.6.0",
    type: "breaking",
    changes: [
      "`Game` and `GameRuntime` now require a `TAction` type parameter. Update game definitions from `Game<MyState>` to `Game<MyState, MyAction>` where `MyAction` is the discriminated union of all actions.",
      "`AvailableAction` input constraints are now type-checked against the action's `data` type. For object data, input keys must match data keys. Constraint types must match field types: arrays require `select`, numbers require `number`, strings require `text`.",
      "New exported type: `ConstraintForType<T>` maps TypeScript types to their matching `FieldConstraint` variant.",
    ],
    migration: `Define action types as discriminated unions in \`state.ts\`, then pass to \`Game\`:

\`\`\`typescript
// state.ts
export type MyAction = { name: "play"; data: string } | { name: "skip" };

// index.ts
import type { MyAction } from "./state";
export const myGame: Game<MyState, MyAction> = { ... };
\`\`\``,
  },
  {
    version: "0.5.0",
    type: "breaking",
    changes: [
      "`GameShell` prop `chrome` renamed to `headerContent`",
      "CSS variable `--game-chrome` renamed to `--game-header`",
    ],
    migration: `Update game clients:
- Rename \`chrome=\` prop to \`headerContent=\` on \`GameShell\`
- Rename \`--game-chrome\` to \`--game-header\` in \`client/styles.css\``,
  },
  {
    version: "0.4.0",
    type: "minor",
    changes: [
      "`primaryColor` removed from `GameManifest`. Header bar color is now derived from `--game-primary` (or `--game-header`) in the game's CSS.",
    ],
    migration: `Remove \`primaryColor\` from the manifest object. To control the header bar color, set \`--game-primary\` (or \`--game-header\` if it should differ from the board primary) in \`client/styles.css\`.`,
  },
  {
    version: "0.3.0",
    type: "breaking",
    changes: [
      "`onAction` signature changed: was `(services, state, playerId, actionName: string, data: unknown)`, now `(services, state, playerId, action: TAction)` with typed action object",
      "`getActions` added as required method on `Phase` — returns `AvailableAction<TAction>[]` for bot/agent action discovery",
      "`Phase` now takes optional second generic for typed actions: `Phase<TState, TAction>`",
      "New types: `GameAction`, `AvailableAction<T>`, `FieldConstraint`, `InputConstraints`",
    ],
    migration: `Update phases:
- Define action types as discriminated unions in state.ts: \`type MyAction = { name: "foo"; data: string } | { name: "bar" }\`
- Add \`getActions(services, state, playerId)\` to each phase returning available actions for that player
- Update \`onAction\` from \`(services, state, playerId, actionName, data)\` to \`(services, state, playerId, action)\` and switch on \`action.name\`
- Add \`satisfies Phase<MyState, MyAction>\` for type safety`,
  },
];

function parseSemver(version: string): [number, number, number] {
  const [major, minor, patch] = version.split(".").map(Number);
  return [major ?? 0, minor ?? 0, patch ?? 0];
}

function compareSemver(a: string, b: string): number {
  const [aMajor, aMinor, aPatch] = parseSemver(a);
  const [bMajor, bMinor, bPatch] = parseSemver(b);
  if (aMajor !== bMajor) return aMajor - bMajor;
  if (aMinor !== bMinor) return aMinor - bMinor;
  return aPatch - bPatch;
}

/**
 * Get changelog entries between two versions (exclusive of from, inclusive of to).
 */
export function getChangelogBetween(
  fromVersion: string | null,
  toVersion: string,
): ChangelogEntry[] {
  return LOOM_SDK_CHANGELOG.filter((entry) => {
    const afterFrom = fromVersion === null || compareSemver(entry.version, fromVersion) > 0;
    const atOrBeforeTo = compareSemver(entry.version, toVersion) <= 0;
    return afterFrom && atOrBeforeTo;
  });
}

/**
 * Format changelog entries into a migration message for the agent.
 */
export function formatMigrationMessage(
  changelog: ChangelogEntry[],
  fromVersion: string,
  toVersion: string,
): string {
  const lines = [
    `The game SDK was updated from v${fromVersion} to v${toVersion}. Update the game code for the following changes:`,
    "",
  ];

  for (const entry of changelog) {
    lines.push(`## v${entry.version} (${entry.type})`);
    for (const change of entry.changes) {
      lines.push(`- ${change}`);
    }
    if (entry.migration) {
      lines.push("");
      lines.push("**Migration:**");
      lines.push(entry.migration);
    }
    lines.push("");
  }

  return lines.join("\n");
}
