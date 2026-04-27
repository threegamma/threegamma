import type { PatternDetector } from "../types";

export const structureDetectors: PatternDetector[] = [
  {
    id: "phase-factory-helpers",
    category: "structure",
    label: "Phase/action/helper factories",
    detect: (g) => g.file("server/phases.ts")?.includes("createGameFactories") ?? false,
    searchEntry: {
      description:
        "Use createGameFactories<TState, TAction>() once after the game types are in scope to destructure `{ phase, action, helper }`. Use phase(...) and action(...) throughout server/phases.ts in place of `} satisfies Phase<S, A>` and `as const` action literals. Use helper(...) to define service-aware helpers with a standard (services, state, ...args) signature instead of brittle `Parameters<typeof phases.x.onAction>[0]` extraction. TypeScript errors stay scoped to the offending phase, action, or helper.",
      apis: ["createGameFactories", "Phase", "AvailableAction", "ServiceContext"],
      agentsMdSection: "How phases work",
    },
  },
  {
    id: "phase-push-pop",
    category: "structure",
    label: "Phase stack (push/pop)",
    detect: (g) => g.sourceContains(/push:\s*["']/) && g.sourceContains(/pop:\s*true/),
    searchEntry: {
      description:
        "Nested phases using push/pop stack for temporary sub-interactions where the action contract changes. Push a child phase for suit selection or multiplayer role changes. Pop returns to the parent phase.",
      apis: ["PhaseResult"],
      agentsMdSection: "How phases work",
    },
  },
  {
    id: "state-driven-subscreens",
    category: "structure",
    label: "State-driven sub-screens (shops, confirmations, results)",
    detect: (g) =>
      g.importsAny("useActions", "useAllActions") &&
      g.sourceContains(/\.some\(.*a\.name|\.length\s*>\s*0/),
    searchEntry: {
      description:
        "Handle shops, result reveals, confirmation dialogs, and bonus screens as state-driven action sets within one phase. Return different actions from getActions based on state flags. The client derives its view from available actions or state — use useActions/useAllActions to check what the player can do, or state flags for mode context.",
      apis: ["useActions", "useAllActions", "Phase", "getActions"],
      agentsMdSection: "How phases work",
    },
  },
  {
    id: "phase-reset",
    category: "structure",
    label: "Phase reset (new round)",
    detect: (g) => g.sourceContains(/reset:\s*["']/),
    searchEntry: {
      description:
        "Clear phase stack and start fresh for new rounds or game resets. Use reset in PhaseResult to clear all pushed phases and begin a new phase from scratch.",
      apis: ["PhaseResult"],
      agentsMdSection: "How to structure a game",
    },
  },
  {
    id: "timer-scoring",
    category: "structure",
    label: "Timer-based scoring",
    detect: (g) => g.importsAny("getElapsedSeconds", "Timer") || g.sourceIncludes("timerStartedAt"),
    searchEntry: {
      description:
        "Track elapsed time for scoring or time pressure. Store start timestamp as state.timerStartedAt via services.date.now() in setup/onEnter. Use getElapsedSeconds() for server-side time checks. Use Timer component from for display. Platform auto-extracts timerStartedAt at match end for leaderboard bestTime.",
      apis: ["getElapsedSeconds", "services.date.now", "Timer"],
      agentsMdSection: "Timer-based games",
    },
  },
  {
    id: "on-resign",
    category: "structure",
    label: "onResign handler",
    detect: (g) => g.sourceIncludes("onResign"),
    searchEntry: {
      description:
        "Handle player resignation with answer reveal. Implement onResign in runtime to show the solution when a player gives up. Reveal answers and return complete with outcome 'quit'.",
      apis: ["GameRuntime", "onResign"],
      agentsMdSection: "How to end a game",
    },
  },
  {
    id: "daily-play-style",
    category: "structure",
    label: "Daily playStyle",
    detect: (g) => g.manifestIncludes('playStyle: "daily"'),
    searchEntry: {
      description:
        "Daily puzzle game where all players get the same puzzle each day. Set playStyle to 'daily' in manifest. Load daily content with services.date.today() as key. Framework shows date automatically. Leaderboard tracks daily scores.",
      apis: ["GameManifest", "ContentService", "DateService"],
      agentsMdSection: "ContentService - Game Content",
    },
  },
  {
    id: "multiplayer-turns",
    category: "structure",
    label: "Turn-based multiplayer",
    detect: (g) =>
      g.manifestHas(/maxPlayers:\s*[2-9]/) &&
      g.sourceContains(/currentPlayer|currentTurn|activePlayer/),
    searchEntry: {
      description:
        "Turn-based multiplayer game with player rotation. Show player avatars via AvatarBar or Avatar with active: true on the current player for turn indication (gold ring). Never add 'Player's turn' text—the avatar ring is the turn indicator. Track currentPlayer in state, advance after each action.",
      apis: ["GameShell", "AvatarBar", "Avatar", "PlayerDisplay", "getOpponentId"],
      agentsMdSection: "Multiplayer games: showing players",
    },
  },
  {
    id: "multiplayer-simultaneous",
    category: "structure",
    label: "Simultaneous multiplayer",
    detect: (g) =>
      g.manifestHas(/maxPlayers:\s*[2-9]/) &&
      !g.sourceContains(/currentPlayer|currentTurn|activePlayer/),
    searchEntry: {
      description:
        "Simultaneous multiplayer where all players act at the same time. Show player avatars via AvatarBar or Avatar with active: true for players who still need to act. Use viewerId in clientState to show different content to each player. Handle actions from any player at any time.",
      apis: ["GameShell", "AvatarBar", "Avatar", "PlayerDisplay"],
      agentsMdSection: "Multiplayer games: showing players",
    },
  },
  {
    id: "asset-declarations",
    category: "structure",
    label: "Asset declarations (Prefabs + custom images)",
    detect: (g) => g.imports("Prefabs") || g.manifestIncludes("images:"),
    searchEntry: {
      description:
        "Declare game assets in the manifest. Use assets.sets with Prefabs for sounds and playing cards. Use assets.images for custom per-game images — each entry has an ID and description that drives AI image generation. Client resolves asset IDs to URLs with useAsset() and renders with Image component. Always handle undefined (asset not yet loaded) with a fallback.",
      apis: ["Prefabs", "AssetManifest", "useAsset", "Image"],
      agentsMdSection: "How game assets work",
    },
  },
  {
    id: "competitive-leaderboard",
    category: "structure",
    label: "Competitive leaderboard",
    detect: (g) => g.manifestIncludes('leaderboardMode: "competitive"'),
    searchEntry: {
      description:
        "Competitive multiplayer with win/loss tracking. Set leaderboardMode to 'competitive' for games with winners and losers. Return outcome 'win', 'loss', or 'draw' in PlayerResult.",
      apis: ["GameManifest", "PlayerResult"],
      agentsMdSection: "How to end a game",
    },
  },
  {
    id: "score-leaderboard",
    category: "structure",
    label: "Score-based leaderboard (high/low)",
    detect: (g) =>
      g.manifestIncludes('leaderboardMode: "high_score"') ||
      g.manifestIncludes('leaderboardMode: "low_score"'),
    searchEntry: {
      description:
        "Score-based leaderboard for solo games. Set leaderboardMode to 'high_score' or 'low_score'. Return score in PlayerResult with outcome 'complete'. Higher or lower score ranks better depending on mode.",
      apis: ["GameManifest", "PlayerResult"],
      agentsMdSection: "How to end a game",
    },
  },
];
