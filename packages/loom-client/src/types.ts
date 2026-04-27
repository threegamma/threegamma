import type { AvailableAction, GameAction, PlayerResult, TutorialHint } from "@fifth-door/loom";
import type { GameEvent } from "@fifth-door/loom-events";
import type { IconifyIcon } from "@iconify/types";
import type { ReactNode } from "react";

export interface PlayerStat {
  label: string;
  value: number | string;
  icon?: IconifyIcon;
  iconClassName?: string;
}

export interface PlayerDisplay {
  playerId: number;
  username: string;
  active: boolean;
  /** Badge icon overlaid on the avatar (e.g. crown for czar, checkmark for submitted) */
  icon?: IconifyIcon;
  primaryStat?: PlayerStat;
}

/**
 * Action metadata for the last state update (SSE-driven updates only).
 * Enables animation queues and optimistic UI.
 */
export interface ActionMeta {
  actionName: string;
  playerId: number;
  params: Record<string, unknown>;
}

/** Computes rest args for an action. Falls back to [data?: unknown] when type cannot be extracted. */
type ActionArgs<TAction extends GameAction, N extends string> = [
  Extract<TAction, { name: N }>,
] extends [never]
  ? [data?: unknown]
  : Extract<TAction, { name: N }> extends infer A
    ? "data" extends keyof A
      ? undefined extends A[keyof A & "data"]
        ? [data?: A[keyof A & "data"]]
        : [data: A[keyof A & "data"]]
      : []
    : [];

/** Type-safe action dispatch. Use with `useAction<MyActionUnion>()` to enforce correct data shapes. */
export type ActionDispatch<TAction extends GameAction = GameAction> = <N extends TAction["name"]>(
  name: N,
  ...args: ActionArgs<TAction, N>
) => Promise<void>;

export interface CreatePostParams {
  contentKey: string;
  title: string;
  gameSlug: string;
}

export interface CreatePostResult {
  postUrl: string;
}

export interface PostCommentParams {
  text: string;
}

export interface PlatformContext {
  type: "reddit" | "web";
  createPost?: (params: CreatePostParams) => Promise<CreatePostResult>;
  postComment?: (params: PostCommentParams) => Promise<void>;
}

/**
 * Context value provided by LoomProvider to game components.
 */
export interface LoomContextValue {
  /** Per-player visible state produced by the game's clientState function */
  state: Record<string, unknown>;
  /** The current player's ID */
  viewerId: number;
  /** Whether the game has ended */
  isComplete: boolean;
  /** Game events (toasts, animations, sounds) from the latest action */
  events: GameEvent[];
  /** Action that caused the last state update (for animation queues) */
  actionMeta?: ActionMeta;
  /** Available actions for the current player in this state */
  actions: AvailableAction[];
  /** Send a named action to the server */
  action: (actionName: string, data?: unknown) => Promise<void>;
  /** Game title for the header fallback */
  gameTitle?: string;
  /** Asset map: asset ID → blob/object URL (e.g. card images) */
  assets: Map<string, string>;
  /** Final results when game is complete */
  results: PlayerResult[] | null;
  /** Host-provided content rendered inside the victory screen (e.g. leaderboard) */
  victoryChildren?: ReactNode;
  /** Whether tutorial mode is active */
  tutorialMode?: boolean;
  /** Server-driven tutorial hints (from clientState or host) */
  tutorialHints?: TutorialHint[];
  /** Whether the header right slot (menu button) should be hidden */
  headerRightHidden?: boolean;
  /** Host-provided platform identity and capabilities */
  platform?: PlatformContext;
}
