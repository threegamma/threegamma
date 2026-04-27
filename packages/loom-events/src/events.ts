// ---------------------------------------------------------------------------
// Event data payloads (wire protocol)
// ---------------------------------------------------------------------------

export interface SoundEffectEventData {
  sound: string;
  volume?: number;
}

export interface MatchLogEventData {
  text: string;
}

export interface ToastEventData {
  message: string;
  type: string;
  duration: number;
}

export interface AnimateEventData {
  targetId: string;
  effect: string;
}

export interface MatchCompleteEventData {
  winner?: unknown;
  results?: unknown;
  dailyStats?: unknown;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// GameEvent union
// ---------------------------------------------------------------------------

/** Fields shared by every event. */
export interface EventBase<TType extends string = string> {
  type: TType;
  targetPlayerIds?: number[];
}

/**
 * Game events emitted via the EventService.
 *
 * These events are accumulated during phase execution and broadcast to clients.
 */
export type GameEvent =
  | (EventBase<"sound_effect"> & { data: SoundEffectEventData })
  | (EventBase<"match_log"> & { data: MatchLogEventData })
  | (EventBase<"toast"> & { data: ToastEventData })
  | (EventBase<"animate"> & { data: AnimateEventData })
  | (EventBase<"match_complete"> & { data: MatchCompleteEventData });

// ---------------------------------------------------------------------------
// Infrastructure events (match channel, not SDK game events)
// ---------------------------------------------------------------------------

export interface StateUpdateEventData {
  gameState: Record<string, unknown> | null;
  layout?: unknown;
  actions?: unknown[];
  stateHash?: string;
}

export interface ChatMessageEventData {
  id: number;
  matchId: number;
  playerId: number;
  content: string;
  createdAt: string;
}

export interface ActionProgressEventData {
  stage: string;
  message: string;
}

export interface GameStartEventData {
  playerCount: number;
}

export interface PlayerActionExecutedEventData {
  playerSlot: number;
  actionName: string;
  success: boolean;
}

export interface SnapshotRevertEventData {
  snapshotId: number;
}

export interface ModificationRequestedEventData {
  jobId: string;
}

export interface PlayerTurnStartEventData {
  playerId: number;
}

export interface BotCapReachedEventData {
  matchId: number;
}

export type InfrastructureEvent =
  | (EventBase<"state_update"> & { data: StateUpdateEventData })
  | (EventBase<"chat_message"> & { data: ChatMessageEventData })
  | (EventBase<"action_progress"> & { data: ActionProgressEventData })
  | (EventBase<"game_start"> & { data: GameStartEventData })
  | (EventBase<"player_action_executed"> & { data: PlayerActionExecutedEventData })
  | (EventBase<"player_turn_start"> & { data: PlayerTurnStartEventData })
  | (EventBase<"snapshot_revert"> & { data: SnapshotRevertEventData })
  | (EventBase<"modification_requested"> & { data: ModificationRequestedEventData })
  | (EventBase<"bot_cap_reached"> & { data: BotCapReachedEventData });

/** Any event that can be broadcast to match channel subscribers (before adding matchId/timestamp). */
export type MatchChannelEvent = GameEvent | InfrastructureEvent;

/** Wire format for broadcasting events to match channel subscribers. */
export type MatchEvent = MatchChannelEvent & {
  matchId: number;
  timestamp: string;
};

// ---------------------------------------------------------------------------
// Client-side derived types
// ---------------------------------------------------------------------------

export interface ToastEvent {
  message: string;
  type: string;
  duration: number;
  targetPlayerIds?: number[];
}

export interface SoundEffectPlayback {
  slug: string;
  volume: number;
  targetPlayerIds?: number[];
}
