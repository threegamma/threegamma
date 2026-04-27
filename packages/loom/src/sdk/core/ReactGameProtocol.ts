import type { GameEvent } from "@fifth-door/loom-events";
import type { AvailableAction, PlayerResult, SerializedGameState } from "./index";

/**
 * Messages sent from the host (web) to the React game bundle (iframe).
 * Note: INIT message is defined in web package (includes host-only fields like gameTitle).
 */
/** Tutorial hint for React games */
export interface TutorialHint {
  /** Unique identifier matching a component's id */
  id: string;
  /** Hint text to display */
  hint: string;
}

export type HostToReactBundleMessage =
  | {
      type: "STATE_UPDATE";
      gameState: SerializedGameState;
      isComplete: boolean;
      results: PlayerResult[] | null;
      viewerId?: number;
      actionMeta?: {
        actionName: string;
        playerId: number;
        params: Record<string, unknown>;
      };
      actions?: AvailableAction[];
    }
  | { type: "STYLES"; stylesCss: string }
  | { type: "INSPECT_MODE"; enabled: boolean }
  | { type: "EVENTS"; events: GameEvent[] }
  | { type: "ASSET_MAP_UPDATE"; assets: Record<string, string> }
  | { type: "TUTORIAL_MODE"; enabled: boolean; hints?: TutorialHint[] }
  | { type: "HEADER_RIGHT_HIDDEN"; hidden: boolean };

/** Game color tokens extracted from CSS custom properties */
export interface GameColors {
  primary: string;
  header: string;
  button: string;
  textOnPrimary: string;
}

/**
 * Player data sent with PLAYER_TAPPED message.
 */
export interface PlayerTappedData {
  playerId: number;
  username?: string;
  active?: boolean;
  primaryStat?: { label: string; value: number | string; icon?: string };
}

/**
 * Messages sent from the React game bundle (iframe) to the host (web).
 */
export type ReactBundleToHostMessage =
  | { type: "READY" }
  | { type: "BUNDLE_MOUNTED"; gameColors: GameColors }
  | { type: "ACTION"; actionName: string; data?: unknown }
  | { type: "MENU_OPEN" }
  | { type: "PLAYER_TAPPED"; player: PlayerTappedData }
  | { type: "BUNDLE_ERROR"; message: string }
  | { type: "IFRAME_ERROR"; message: string; stack?: string; source?: string }
  | { type: "NAVIGATION_ATTEMPT"; api: string };

export function isReactBundleToHostMessage(msg: unknown): msg is ReactBundleToHostMessage {
  if (!msg || typeof msg !== "object") return false;
  const type = (msg as { type?: string }).type;
  return (
    type === "READY" ||
    type === "BUNDLE_MOUNTED" ||
    type === "ACTION" ||
    type === "MENU_OPEN" ||
    type === "PLAYER_TAPPED" ||
    type === "BUNDLE_ERROR" ||
    type === "IFRAME_ERROR" ||
    type === "NAVIGATION_ATTEMPT"
  );
}
