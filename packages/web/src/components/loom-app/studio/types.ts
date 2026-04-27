import type { GameAction, Player } from "@fifth-door/loom";
import type {
  AgentTestObservation,
  BuildStage,
  LoomMessageImage,
  Question,
  QuestionsData,
} from "@fifth-door/schemas";

export type LoomSessionId = string;

export interface ChatSession {
  id: LoomSessionId;
  title: string;
  hasGame: boolean;
  gameId: number | null;
  gameSlug: string | null;
  devMode: boolean;
  updatedAt: Date;
  createdAt: Date;
}

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  promptCachedTokens?: number;
  promptCacheCreationTokens?: number;
  modelKey?: string;
}

export interface BuildCycleTiming {
  label: string;
  durationMs: number;
  userMessageId: number;
}

export interface SessionUsageSnapshot {
  tokenSummary: {
    totals: {
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      promptCachedTokens: number;
      promptCacheCreationTokens: number;
    };
    byModel: Record<
      string,
      {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
        promptCachedTokens: number;
        promptCacheCreationTokens: number;
      }
    >;
  } | null;
  imageSummary: {
    count: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    cost: number;
  } | null;
  timingSummary: {
    totalMs: number;
    cycles: BuildCycleTiming[];
  } | null;
}

export interface ChatMessage {
  id: number;
  role: "user" | "assistant" | "system" | "attachment" | "tool";
  content: string;
  toolName: string | null;
  userMessage: string | null;
  createdAt: Date;
  usage?: TokenUsage | null;
  /** Token usage from tool calls that made LLM calls */
  toolUsage?: TokenUsage[] | null;
  /** Model info - if used differs from selected, failover occurred */
  model?: { selected: string; used: string } | null;
  /** Optional image URL to display in the message */
  imageUrl?: string | null;
  /** Short summary of tool arguments (e.g. file path, search query) */
  toolArgSummary?: string | null;
  /** Expandable output summary lines (e.g. matched files, compile errors) */
  toolOutputSummary?: string[] | null;
  /** Whether the tool call succeeded */
  toolSuccess?: boolean;
  /** Duration of the tool call in milliseconds */
  toolDurationMs?: number;
  /** Label for an element that was attached/inspected when this message was sent */
  attachedElementLabel?: string | null;
  /** Q&A data for messages that contain answered questions */
  questionsData?: QuestionsData | null;
  /** Whether this message is internal-only (dev mode) */
  isInternal?: boolean;
  /** User-attached images for this message */
  images?: LoomMessageImage[] | null;
  /** Image generation usage for this turn (cover art + assets) */
  imageUsage?: {
    count: number;
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    cost?: number;
  } | null;
  buildProgress?: {
    isEdit: boolean;
    isRemix?: boolean;
    completed: boolean;
    stage?: BuildStage;
  } | null;
}

export type ViewMode = "chat" | "data" | "game" | "assets" | "publish";
export type SessionState = "idle" | "ready" | "processing" | "generating";

export interface LastError {
  message: string;
  lastUserMessageId: number;
  recoverable: boolean;
  timestamp: string;
}

export interface QueuedMessage {
  id: number;
  content: string;
}

export interface ActiveQuestions {
  questions: Question[];
  answers?: string[];
}

/** Agent test state for visual playback in the preview panel */
export interface AgentTestState {
  /** Current test session ID */
  sessionId: string;
  /** Players in the test session */
  players: Player[];
  /** Current observation state from the agent's test */
  observation: AgentTestObservation;
  /** Description of the last action taken */
  lastAction?: AgentTestAction;
  /** Counter that increments with each update - used for React key */
  updateCount: number;
}

/** Describes the last action the agent took during testing */
export type AgentTestAction =
  | { type: "start" }
  | { type: "action"; playerId: number; action: GameAction }
  | { type: "observe"; playerId: number }
  | { type: "state_set" }
  | { type: "rewind"; turn: number };
