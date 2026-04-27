import { logger } from "@fifth-door/logger";
import type { AvailableAction } from "@fifth-door/loom";
import type { BotDecisionHistory, BotDecisionHistoryEntry } from "@fifth-door/simulation";
import { makeBotDecision } from "@fifth-door/simulation";
import { inngest } from "../client";
import { executeAction, getBotActions, notifyBotCapReached } from "../lib/internalApiClient";

const MAX_BOT_ACTIONS_PER_CHAIN = 20;
const MAX_DECISION_ATTEMPTS = 5;

export interface BotTurnEventData {
  matchId: number;
  actionCount?: number;
}

export const executeBotTurn = inngest.createFunction(
  {
    id: "execute-bot-turn",
    name: "Execute Bot Turn",
    retries: 3,
    concurrency: [{ limit: 1, key: "event.data.matchId" }],
  },
  { event: "bot.turn" },
  async ({ event, container }) => {
    const { matchId, actionCount = 0 } = event.data as BotTurnEventData;
    logger.info(`executeBotTurn triggered for match ${matchId}, actionCount=${actionCount}`);

    const {
      matchRepository,
      matchLogRepository,
      gameRepository,
      gameVersionRepository,
      lobbyPlayerRepository,
      botStrategyRepository,
    } = container.cradle;

    const match = await matchRepository.findByIdWithLobby(matchId);
    if (!match || match.status !== "active") {
      logger.info(`Match ${matchId} is not active, stopping bot execution`);
      return { success: false, reason: "match_not_active" };
    }

    if (actionCount >= MAX_BOT_ACTIONS_PER_CHAIN) {
      logger.info(`Bot reached max actions (${MAX_BOT_ACTIONS_PER_CHAIN}) in match ${matchId}`);
      await notifyBotCapReached(matchId);
      return { success: false, reason: "max_actions_reached" };
    }

    if (!match.lobby) {
      logger.info(`Match ${matchId} has no lobby`);
      return { success: false, reason: "no_lobby" };
    }

    const botSlots = await lobbyPlayerRepository.getBotSlots(match.lobby.id);

    if (botSlots.length === 0) {
      logger.info(`No bots in match ${matchId}`);
      return { success: false, reason: "no_bots" };
    }

    const gameVersion = await gameVersionRepository.findById(match.gameVersionId);
    if (!gameVersion) {
      return { success: false, reason: "game_version_not_found" };
    }

    const game = await gameRepository.findById(gameVersion.gameId);
    const rulebook = game?.rulebook || "No rulebook provided";

    let botWithActions: {
      playerSlot: number;
      actions: AvailableAction[];
      gameState: Record<string, unknown>;
    } | null = null;
    for (const playerSlot of botSlots) {
      try {
        const { actions, gameState } = await getBotActions(matchId, playerSlot);
        if (actions && actions.length > 0) {
          botWithActions = { playerSlot, actions, gameState };
          break;
        } else {
          logger.debug(`Bot ${playerSlot} has no actions in match ${matchId}`);
        }
      } catch (error) {
        logger.warn(`Failed to get actions for bot ${playerSlot} in match ${matchId}`, {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }

    if (!botWithActions) {
      logger.info(`No bots have available actions in match ${matchId}`);
      return { success: false, reason: "no_bot_actions" };
    }

    const { playerSlot } = botWithActions;
    let cachedBotData: { gameState: Record<string, unknown>; actions: AvailableAction[] } | null =
      botWithActions;

    const decisionHistory = await buildDecisionHistory(matchLogRepository, matchId, playerSlot);
    const currentStrategy = await botStrategyRepository.getOrCreate(matchId, playerSlot);

    let executed = false;
    for (let attempt = 1; attempt <= MAX_DECISION_ATTEMPTS; attempt++) {
      try {
        const { gameState, actions } = cachedBotData ?? (await getBotActions(matchId, playerSlot));
        cachedBotData = null;

        if (!actions || actions.length === 0) {
          logger.info(`No actions available for bot ${playerSlot} in match ${matchId}`);
          break;
        }

        const decision = await makeBotDecision(
          actions,
          gameState,
          playerSlot,
          rulebook,
          decisionHistory,
          { currentStrategy },
        );

        logger.info(`🤖 Bot ${playerSlot} chose action: ${decision.action.name}`, {
          matchId,
          action: decision.action.name,
          params: decision.params,
          reasoning: decision.reasoning,
          strategyNotes: decision.strategyUpdate?.strategicNotes,
        });

        // Resolve action data:
        // - input + params: bot-provided values (single input unwraps, multi merges with defaults)
        // - object data + params: merge params over data (handles both prefilled and template actions)
        // - fallback: raw data or params
        const { input, data } = decision.action;
        const params = decision.params ?? {};
        const inputKeys = input ? Object.keys(input) : [];

        let actionData: unknown;
        if (input && inputKeys.length === 1) {
          actionData = params[inputKeys[0]];
        } else if (input && inputKeys.length > 1) {
          const defaults = typeof data === "object" && data !== null ? data : {};
          actionData = { ...defaults, ...params };
        } else if (typeof data === "object" && data !== null) {
          actionData = { ...data, ...params };
        } else {
          actionData = data ?? params;
        }

        const result = await executeAction(matchId, playerSlot, decision.action.name, {
          data: actionData,
        });

        if (!result.success) {
          logger.warn(`Bot ${playerSlot} action failed: ${result.message}`, { matchId, attempt });
          const failedEntry: BotDecisionHistoryEntry = {
            playerSlot,
            actionName: decision.action.name,
            params: decision.params || {},
            success: false,
            error: result.message,
            timestamp: new Date(),
          };
          decisionHistory.decisions.unshift(failedEntry);
          continue;
        }

        if (decision.strategyUpdate) {
          // Merge old notes with new ones to prevent memory loss
          const mergedNotes = [
            ...new Set([
              ...(decision.strategyUpdate.strategicNotes || []),
              ...(currentStrategy?.strategicNotes || []),
            ]),
          ].slice(0, 10); // Keep max 10 notes

          await botStrategyRepository.upsert(matchId, playerSlot, {
            ...decision.strategyUpdate,
            strategicNotes: mergedNotes,
          });
        }

        executed = true;
        break;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        logger.error(`Bot ${playerSlot} attempt ${attempt} error: ${errorMessage}`);

        decisionHistory.decisions.unshift({
          playerSlot,
          actionName: "invalid_selection",
          params: {},
          success: false,
          error: errorMessage,
          timestamp: new Date(),
        });
      }
    }

    if (!executed) {
      logger.warn(
        `Bot ${playerSlot} failed all ${MAX_DECISION_ATTEMPTS} attempts in match ${matchId}`,
      );
      return { success: false, reason: "all_attempts_failed" };
    }

    const updatedMatch = await matchRepository.findById(matchId);
    if (!updatedMatch || updatedMatch.status !== "active") {
      return { success: true, reason: "match_ended" };
    }

    let hasMoreBotActions = false;
    for (const botId of botSlots) {
      try {
        const { actions } = await getBotActions(matchId, botId);
        if (actions && actions.length > 0) {
          hasMoreBotActions = true;
          break;
        }
      } catch {
        // Skip
      }
    }

    if (hasMoreBotActions) {
      await inngest.send({
        name: "bot.turn",
        data: { matchId, actionCount: actionCount + 1 },
      });
    }

    return { success: true, actionsExecuted: actionCount + 1 };
  },
);

async function buildDecisionHistory(
  matchLogRepository: {
    getAllForMatch: (matchId: number) => Promise<
      Array<{
        text: string;
        visibleTo?: string[] | null;
        visibleExcept?: string[] | null;
        createdAt: Date;
      }>
    >;
  },
  matchId: number,
  playerSlot: number,
): Promise<BotDecisionHistory> {
  try {
    const logs = await matchLogRepository.getAllForMatch(matchId);
    const playerSlotStr = playerSlot.toString();
    const visibleLogs = logs.filter((log) => {
      if (log.visibleTo && log.visibleTo.length > 0) {
        return log.visibleTo.includes(playerSlotStr);
      }
      if (log.visibleExcept && log.visibleExcept.length > 0) {
        return !log.visibleExcept.includes(playerSlotStr);
      }
      return true;
    });

    return {
      decisions: [],
      activityLogs: visibleLogs.slice(0, 20).map((log) => ({
        text: log.text,
        timestamp: log.createdAt,
      })),
    };
  } catch {
    return { decisions: [], activityLogs: [] };
  }
}
