import type { KyselyDatabase } from "@fifth-door/db";
import type {
  GameRepository,
  GameTagRepository,
  LobbyPlayerRepository,
  MatchLogRepository,
  MatchRepository,
  MatchResultsRepository,
  UserAchievementRepository,
} from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";
import type { MatchChannelEvent } from "@fifth-door/loom-events";
import type { MatchEventBroadcaster, Simulator } from "@fifth-door/simulation";
import * as Sentry from "@sentry/node";
import { triggerBotTurnIfNeeded } from "../lib/botHelpers";
import { computeStateHash, processMatchCompleteEvent } from "../lib/matchHelpers";
import type { BotTrigger } from "./BotTrigger";

export interface ExecuteActionParams {
  matchId: number;
  playerSlot: number;
  actionName: string;
  params?: Record<string, unknown>;
  skipBotTurnTrigger?: boolean;
  /** Authenticated user ID (persistent UUID). Absent for bot actions. */
  userId?: string;
}

export interface ExecuteActionResult {
  success: boolean;
  message?: string;
  events?: MatchChannelEvent[];
  gameState?: Record<string, unknown> | null;
}

export class MatchActionService {
  constructor(
    private simulator: Simulator,
    private matchRepository: MatchRepository,
    private matchLogRepository: MatchLogRepository,
    private matchEventBroadcaster: MatchEventBroadcaster,
    private matchResultsRepository: MatchResultsRepository,
    private gameRepository: GameRepository,
    private lobbyPlayerRepository: LobbyPlayerRepository,
    private userAchievementRepository: UserAchievementRepository,
    private gameTagRepository: GameTagRepository,
    private database: KyselyDatabase,
    private botTrigger: BotTrigger,
  ) {}

  async executeAction(params: ExecuteActionParams): Promise<ExecuteActionResult> {
    const {
      matchId,
      playerSlot,
      actionName,
      params: actionParams,
      skipBotTurnTrigger,
      userId,
    } = params;

    return Sentry.startSpan(
      {
        name: "MatchActionService.executeAction",
        attributes: {
          matchId,
          playerSlot,
          actionName,
          ...(userId ? { userId } : {}),
        },
      },
      () =>
        this.executeActionInternal(
          matchId,
          playerSlot,
          actionName,
          actionParams,
          skipBotTurnTrigger,
        ),
    );
  }

  private async executeActionInternal(
    matchId: number,
    playerSlot: number,
    actionName: string,
    actionParams: Record<string, unknown> | undefined,
    skipBotTurnTrigger: boolean | undefined,
  ): Promise<ExecuteActionResult> {
    const match = await this.matchRepository.findByIdWithGameCode(matchId);
    if (!match || !match.gameState) {
      return { success: false, message: "Match not found or not started" };
    }

    const result = await this.simulator.executeAction({
      matchId,
      actionName,
      playerSlot,
      params: actionParams || {},
    });

    if (!result.success) {
      return {
        success: false,
        message: result.message,
        events: result.events || [],
      };
    }

    if (result.gameState) {
      await this.matchRepository.updateGameState(matchId, result.gameState);
    }

    await this.broadcastStateToAllPlayers(matchId, playerSlot, actionName, actionParams, result);

    await this.processEvents(matchId, actionParams, result);

    if (!skipBotTurnTrigger) {
      const isMatchComplete = result.events?.some((e) => e.type === "match_complete") ?? false;
      if (!isMatchComplete && result.gameState) {
        const matchWithLobby = await this.matchRepository.findByIdWithLobby(matchId);
        if (matchWithLobby?.lobby) {
          await triggerBotTurnIfNeeded({
            lobbyId: matchWithLobby.lobby.id,
            lobbyPlayerRepository: this.lobbyPlayerRepository,
            matchId,
            botTrigger: this.botTrigger,
          });
        }
      }
    }

    return {
      success: true,
      message: result.message,
      events: result.events || [],
      gameState: result.gameState,
    };
  }

  private async broadcastStateToAllPlayers(
    matchId: number,
    playerSlot: number,
    actionName: string,
    actionParams: Record<string, unknown> | undefined,
    result: {
      gameState?: Record<string, unknown> | null;
      events?: MatchChannelEvent[];
    },
  ): Promise<void> {
    const matchWithLobby = await this.matchRepository.findByIdWithLobby(matchId);
    if (!matchWithLobby?.lobby?.players) return;

    const playerSlots = matchWithLobby.lobby.players.map((p) => p.playerSlot);

    await Promise.all(
      playerSlots.map(async (recipientSlot) => {
        try {
          const playerData = await this.simulator.getPlayerMatchData({
            matchId,
            playerSlot: recipientSlot,
          });

          await this.matchEventBroadcaster.publishToPlayer(matchId, recipientSlot, {
            type: "state_update",
            data: {
              gameState: playerData.gameState,
              actions: playerData.actions,
              stateHash: computeStateHash(playerData),
              isGameComplete: result.events?.some((e) => e.type === "match_complete") ?? false,
              actionMeta: { actionName, playerId: playerSlot, params: actionParams || {} },
              events: result.events ?? [],
            },
          });
        } catch (error) {
          logger.error(`Failed to broadcast state to player ${recipientSlot}:`, error);
        }
      }),
    );

    logger.info(`📤 Broadcast state_update to ${playerSlots.length} players for match ${matchId}`);
  }

  private async processEvents(
    matchId: number,
    actionParams: Record<string, unknown> | undefined,
    result: {
      gameState?: Record<string, unknown> | null;
      events?: MatchChannelEvent[];
    },
  ): Promise<void> {
    if (!result.events || result.events.length === 0) return;

    logger.info(
      `🎯 Processing ${result.events.length} events:`,
      result.events.map((e) => e.type),
    );

    for (const event of result.events) {
      logger.info(`📝 Processing event:`, { type: event.type, data: event.data });

      if (event.type === "sound_effect") {
        await this.matchEventBroadcaster.broadcastMatchEvent(matchId, event);
        logger.info(`🔊 Broadcast sound effect: ${event.data.sound}`);
      } else if (event.type === "match_log") {
        try {
          await this.matchLogRepository.create({
            matchId,
            text: event.data.text,
            visibleTo: event.targetPlayerIds?.map(String),
          });
        } catch (error) {
          logger.error("Failed to persist match_log:", error);
        }
      } else if (event.type === "match_complete") {
        try {
          await processMatchCompleteEvent({
            event,
            matchId,
            gameState: result.gameState ?? null,
            params: actionParams || {},
            matchRepository: this.matchRepository,
            gameRepository: this.gameRepository,
            matchResultsRepository: this.matchResultsRepository,
            matchEventBroadcaster: this.matchEventBroadcaster,
            lobbyPlayerRepository: this.lobbyPlayerRepository,
            userAchievementRepository: this.userAchievementRepository,
            gameTagRepository: this.gameTagRepository,
            database: this.database,
          });
        } catch (error) {
          logger.error("❌ Failed to update match status:", error);
          throw error;
        }
      }
    }
  }
}
