import type {
  GameRepository,
  GameVersionRepository,
  LoomMessageRepository,
  UserRepository,
} from "@fifth-door/db/repositories";
import type { AgentSession } from "@fifth-door/loom-agent";
import type { ToolResultEventData } from "@fifth-door/schemas";
import type { MatchEventBroadcaster } from "@fifth-door/simulation";

export interface MarkBuiltContext {
  session: AgentSession;
  sessionId: number;
  publicSessionId: string;
  channel: string;
  buildProgressMessageId: number | null;
  advanceBuildStage: (stage: "ready") => Promise<void>;
  saveGameFilesOnReady: (gameId: number) => Promise<void>;
  gameRepository: GameRepository;
  gameVersionRepository: GameVersionRepository;
  userRepository: UserRepository;
  loomMessageRepository: LoomMessageRepository;
  matchEventBroadcaster: MatchEventBroadcaster;
}

export type MarkBuiltEventData = ToolResultEventData;
