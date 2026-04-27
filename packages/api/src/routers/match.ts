import { inngest } from "@fifth-door/background-jobs";
import { logger } from "@fifth-door/logger";
import {
  EXECUTE_ACTION_RESPONSE_SCHEMA,
  GET_MATCH_INPUT_SCHEMA,
  GET_MATCH_LOGS_INPUT_SCHEMA,
  GET_MATCH_LOGS_RESPONSE_SCHEMA,
  GET_MATCH_RESULTS_INPUT_SCHEMA,
  GET_MATCH_RESULTS_RESPONSE_SCHEMA,
  GET_MATCH_SNAPSHOTS_INPUT_SCHEMA,
  LEAVE_MATCH_INPUT_SCHEMA,
  LEAVE_MATCH_RESPONSE_SCHEMA,
  MARK_MATCH_FINISHED_INPUT_SCHEMA,
  MARK_MATCH_FINISHED_RESPONSE_SCHEMA,
  MATCH_EXECUTE_ACTION_INPUT_SCHEMA,
  MATCH_LIST_ITEM_SCHEMA,
  MATCH_STATE_INPUT_SCHEMA,
  MATCH_STATE_RESPONSE_SCHEMA,
  MATCH_UPDATES_INPUT_SCHEMA,
  MATCH_WITH_LOBBY_SCHEMA,
  REPORT_GAME_INPUT_SCHEMA,
  REPORT_GAME_RESPONSE_SCHEMA,
  REPORT_NAVIGATION_ATTEMPT_INPUT_SCHEMA,
  REPORT_NAVIGATION_ATTEMPT_RESPONSE_SCHEMA,
  RESTART_MATCH_INPUT_SCHEMA,
  RESTART_MATCH_RESPONSE_SCHEMA,
  REVERT_MATCH_SNAPSHOT_INPUT_SCHEMA,
  REVERT_MATCH_SNAPSHOT_RESPONSE_SCHEMA,
} from "@fifth-door/schemas";
import { slack } from "@fifth-door/utils";
import * as Sentry from "@sentry/node";
import { z } from "zod";
import { protectedRouter } from "../context";
import { triggerBotTurnIfNeeded } from "../lib/botHelpers";
import { computeStateHash } from "../lib/matchHelpers";

export const router = protectedRouter.router({
  matches: protectedRouter.router({
    // List all matches
    list: protectedRouter.output(z.array(MATCH_LIST_ITEM_SCHEMA)).handler(async ({ context }) => {
      return await context.cradle.matchRepository.findAllWithLobby();
    }),

    // Count active matches
    count: protectedRouter
      .output(z.object({ activeCount: z.number() }))
      .handler(async ({ context }) => {
        return await context.cradle.matchRepository.countActiveMatches();
      }),

    // Get match by ID for gameplay
    getById: protectedRouter
      .input(GET_MATCH_INPUT_SCHEMA)
      .output(MATCH_WITH_LOBBY_SCHEMA.nullable())
      .handler(async ({ input, context }) => {
        const match = await context.cradle.matchRepository.findByIdWithLobby(input.id);
        if (!match) return null;

        // Find current user's player record and slot
        const currentUserPlayer = match.lobby?.players.find(
          (player) => player.userId === context.user.id,
        );

        const isLobbyCreator = match.lobby?.creatorUserId === context.user.id;
        if (!currentUserPlayer && !isLobbyCreator) {
          throw new Error("You are not a member of this match");
        }

        return {
          ...match,
          currentUserSlot: currentUserPlayer?.playerSlot,
        };
      }),

    // Game state for active match
    state: protectedRouter
      .input(MATCH_STATE_INPUT_SCHEMA)
      .output(MATCH_STATE_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const match = await context.cradle.matchRepository.findByIdWithGameCode(input.matchId);

        if (!match || !match.gameState) {
          return {
            gameState: null,
            stateHash: "",
          };
        }

        const { gameState, actions } = await Sentry.startSpan(
          { name: "match.state.getPlayerMatchData" },
          () =>
            context.cradle.simulator.getPlayerMatchData({
              matchId: input.matchId,
              playerSlot: input.playerSlot,
            }),
        );

        // Check if game is complete and get final timer value
        const isGameComplete = match.status === "completed";
        let gameTimerAccumulated: number | null = null;

        if (isGameComplete) {
          const results = await context.cradle.matchResultsRepository.findByMatchId(input.matchId);
          if (results.length > 0 && results[0].gameTimerAccumulated != null) {
            gameTimerAccumulated = Number(results[0].gameTimerAccumulated);
          }
        }

        return {
          gameState,
          actions,
          stateHash: computeStateHash({ gameState, actions }),
          isGameComplete,
          gameTimerAccumulated,
        };
      }),

    // Match results for completed matches
    getResults: protectedRouter
      .input(GET_MATCH_RESULTS_INPUT_SCHEMA)
      .output(GET_MATCH_RESULTS_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const match = await context.cradle.matchRepository.findByIdWithLobby(input.matchId);
        if (!match) {
          throw new Error("Match not found");
        }

        const isCurrentUserPlayer =
          match.lobby?.players.some((player) => player.userId === context.user.id) ?? false;
        const isLobbyCreator = match.lobby?.creatorUserId === context.user.id;
        if (!isCurrentUserPlayer && !isLobbyCreator) {
          throw new Error("You are not a member of this match");
        }

        const results = await context.cradle.matchResultsRepository.findByMatchId(input.matchId);
        return results.map((result) => ({
          playerId: result.playerSlot,
          outcome: result.outcome as "win" | "loss" | "draw" | "complete" | "eliminated" | "quit",
          score: result.score != null ? Number(result.score) : null,
          placement: result.placement ?? null,
        }));
      }),

    // Execute action in match
    executeAction: protectedRouter
      .input(MATCH_EXECUTE_ACTION_INPUT_SCHEMA)
      .output(EXECUTE_ACTION_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const result = await context.cradle.matchActionService.executeAction({
          matchId: input.matchId,
          playerSlot: input.playerSlot,
          actionName: input.actionName,
          params: input.params,
          userId: context.user.id,
        });

        return {
          success: result.success,
          message: result.message || (result.success ? "Action executed" : "Action failed"),
          events: result.events,
        };
      }),

    // Get match snapshots
    snapshots: protectedRouter
      .input(GET_MATCH_SNAPSHOTS_INPUT_SCHEMA)
      .output(
        z.array(
          z.object({
            id: z.number(),
            matchId: z.number(),
            playerId: z.number().nullable(),
            trigger: z.string(),
            snapshotData: z.unknown(), // Raw JSONB data that needs parsing
            createdAt: z.date(),
          }),
        ),
      )
      .handler(async ({ input, context }) => {
        return await context.cradle.gameSnapshotRepository.findByMatchId(input.matchId);
      }),

    // Revert to snapshot
    revertToSnapshot: protectedRouter
      .input(REVERT_MATCH_SNAPSHOT_INPUT_SCHEMA)
      .output(REVERT_MATCH_SNAPSHOT_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        try {
          const result = await context.cradle.simulator.revertToSnapshot({
            matchId: input.matchId, // Pass match ID as match ID
            snapshotId: input.snapshotId,
          });

          return result;
        } catch (error) {
          logger.error("Error reverting to snapshot:", error);
          return {
            success: false,
            message: "Failed to revert to snapshot",
          };
        }
      }),

    // Mark match as finished
    markFinished: protectedRouter
      .input(MARK_MATCH_FINISHED_INPUT_SCHEMA)
      .output(MARK_MATCH_FINISHED_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        try {
          const success = await context.cradle.matchRepository.markCompleted(input.matchId);

          if (!success) {
            return { success: false, message: "Match not found" };
          }

          return { success: true, message: "Match marked as finished" };
        } catch (error) {
          logger.error("Error marking match as finished:", error);
          return {
            success: false,
            message: "Failed to mark match as finished",
          };
        }
      }),

    // Leave match
    leaveMatch: protectedRouter
      .input(LEAVE_MATCH_INPUT_SCHEMA)
      .output(LEAVE_MATCH_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        try {
          // Get match with lobby information to check if user is a member
          const match = await context.cradle.matchRepository.findByIdWithLobby(input.matchId);

          if (!match) {
            return { success: false, message: "Match not found" };
          }

          // Check if user is a member of the match (via lobby players)
          const userIsMember = match.lobby?.players.some(
            (player) => player.userId === context.user.id,
          );

          if (!userIsMember) {
            return { success: false, message: "You are not a member of this match" };
          }

          // Mark the match as completed if it's still active
          if (match.status === "active") {
            await context.cradle.matchRepository.markCompleted(input.matchId);
          }

          return { success: true, message: "Successfully left match" };
        } catch (error) {
          logger.error("Error leaving match:", error);
          return {
            success: false,
            message: "Failed to leave match",
          };
        }
      }),

    reportGame: protectedRouter
      .input(REPORT_GAME_INPUT_SCHEMA)
      .output(REPORT_GAME_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const report = await context.cradle.gameReportRepository.create({
          reporterUserId: context.user.id,
          gameId: input.gameId ?? null,
          matchId: input.matchId ?? null,
          reason: input.reason,
        });

        let gameTitle: string | null = null;
        if (input.gameId) {
          const game = await context.cradle.gameRepository.findById(input.gameId);
          gameTitle = game?.title ?? null;
        }

        void slack.notifyGameReport({
          reportId: report.id,
          reason: input.reason,
          reporterUsername: context.user.name ?? context.user.email,
          reporterEmail: context.user.email,
          gameId: input.gameId ?? null,
          gameTitle,
          matchId: input.matchId ?? null,
        });

        return { success: true };
      }),

    // Restart match
    restartMatch: protectedRouter
      .input(RESTART_MATCH_INPUT_SCHEMA)
      .output(RESTART_MATCH_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        try {
          // Get match with lobby information to check if user is a member
          const match = await context.cradle.matchRepository.findByIdWithLobby(input.matchId);

          if (!match) {
            return { success: false, message: "Match not found" };
          }

          // Check if user is a member of the match (via lobby players)
          const userIsMember = match.lobby?.players.some(
            (player) => player.userId === context.user.id,
          );

          if (!userIsMember) {
            return { success: false, message: "You are not a member of this match" };
          }

          // Restart the game using the simulator
          const startResult = await context.cradle.simulator.startGame({
            matchId: input.matchId,
            playerCount: match.playerCount,
          });

          if (!startResult.success) {
            return {
              success: false,
              message: startResult.message || "Failed to restart game",
            };
          }

          // Update match to active status with the fresh game state
          await context.cradle.matchRepository.updateStatus(
            input.matchId,
            "active",
            startResult.gameState,
          );

          // Clear all match logs when restarting
          await context.cradle.matchLogRepository.deleteForMatch(input.matchId);

          // Broadcast match restart event
          if (match.lobby) {
            await context.cradle.matchEventBroadcaster.broadcastLobbyEvent(match.lobby.id, {
              type: "match_restarted",
              data: {
                matchId: input.matchId,
                playerCount: match.playerCount,
              },
            });
          }

          // Trigger bot turn if current player is a bot
          if (startResult.gameState && match.lobby) {
            await triggerBotTurnIfNeeded({
              lobbyId: match.lobby.id,
              lobbyPlayerRepository: context.cradle.lobbyPlayerRepository,
              matchId: input.matchId,
              botTrigger: context.cradle.botTrigger,
            });
          }

          return { success: true, message: "Game restarted successfully" };
        } catch (error) {
          logger.error("Error restarting match:", error);
          return {
            success: false,
            message: "Failed to restart match",
          };
        }
      }),

    // Get match logs for a player with visibility filtering
    logs: protectedRouter
      .input(GET_MATCH_LOGS_INPUT_SCHEMA)
      .output(GET_MATCH_LOGS_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const logs = await context.cradle.matchLogRepository.getForPlayer(
          input.matchId,
          input.playerSlot,
          input.offset ?? 0,
          input.limit ?? 50,
        );

        return logs;
      }),

    // Server-Sent Events for real-time match updates
    matchUpdates: protectedRouter.input(MATCH_UPDATES_INPUT_SCHEMA).handler(async function* ({
      input,
      context,
      signal,
    }) {
      const { matchId, playerSlot } = input;

      // Create a promise-based event queue for the generator
      const eventQueue: Array<unknown> = [];
      let unsubscribe: (() => void) | null = null;

      // Subscribe to Redis events for this match as this specific player
      try {
        unsubscribe = await context.cradle.matchEventBroadcaster.subscribeToMatchAsPlayer(
          matchId,
          playerSlot,
          (event: unknown) => {
            eventQueue.push(event);
          },
        );

        // Send initial connection event
        const initialEvent = {
          type: "connection",
          data: { status: "connected" },
          matchId,
          timestamp: new Date().toISOString(),
        };
        yield initialEvent;

        // Keep the generator alive and yield events as they come
        while (!signal?.aborted) {
          if (eventQueue.length > 0) {
            const event = eventQueue.shift();
            yield event;
          } else {
            // Wait a bit before checking again to avoid busy waiting
            await new Promise((resolve) => setTimeout(resolve, 100));
          }
        }
      } catch (error) {
        logger.error(`❌ [SSE] Error in generator for match ${matchId}:`, error);
        throw error;
      } finally {
        if (unsubscribe) {
          unsubscribe();
        }
      }
    }),

    // Request game modification for match
    requestModification: protectedRouter
      .input(
        z.object({
          matchId: z.number(),
          changeDescription: z.string().min(1),
        }),
      )
      .output(
        z.object({
          success: z.boolean(),
          jobId: z.number(),
          message: z.string(),
        }),
      )
      .handler(async ({ input, context }) => {
        const { matchId, changeDescription } = input;

        // Verify match exists and user is a member
        const match = await context.cradle.matchRepository.findByIdWithLobby(matchId);
        if (!match) {
          throw new Error("Match not found");
        }

        const userIsMember = match.lobby?.players.some(
          (player) => player.userId === context.user.id,
        );
        if (!userIsMember) {
          throw new Error("You are not a member of this match");
        }

        // Get game version and game ID
        const gameVersion = await context.cradle.gameVersionRepository.findById(
          match.gameVersionId,
        );
        if (!gameVersion) {
          throw new Error(`Game version not found for ID ${match.gameVersionId}`);
        }

        const gameId = gameVersion.gameId;
        if (!gameId) {
          throw new Error("Game version has no associated game ID");
        }

        // Verify game has existing files to modify
        if (!gameVersion.files) {
          throw new Error(
            "Game has no existing code to modify. Generate the game first before making modifications.",
          );
        }

        // Create a job record for the modification plan
        const job = await context.cradle.jobRepository.create({
          externalId: "plan-creation",
          type: "builder-modification-plan",
          status: "pending",
          gameId: gameId,
          currentStep: "initializing",
          totalSteps: 1,
          completedSteps: 0,
          progress: 0,
        });

        // Send event to Inngest to start plan creation
        const inngestEvent = await inngest.send({
          name: "game.modify.plan",
          data: {
            gameId,
            jobId: job.id,
            changeDescription,
            autoApprove: true,
          },
        });

        const eventId = inngestEvent.ids[0];

        // Update job with the event ID
        await context.cradle.jobRepository.update(job.id, {
          externalId: `event-${eventId}`,
        });

        // Save the user's request in AI assistant chat
        const conversation =
          await context.cradle.conversationRepository.findOrCreateBuilderConversation(gameId);

        const userMessage = await context.cradle.messageRepository.createBuilderMessage({
          conversationId: conversation.id,
          userId: context.user.id,
          content: changeDescription,
          metadata: { jobId: job.id, command: "edit" },
        });

        // Save AI confirmation response
        await context.cradle.messageRepository.createLLMResponse(
          conversation.id,
          "I've received your modification request and I'm working on it now...",
          { jobId: job.id },
        );

        // Broadcast to game channel
        await context.cradle.matchEventBroadcaster.broadcastGameEvent(gameId, {
          type: "conversation_message",
          data: { userMessage },
        });

        // Broadcast notification to match
        await context.cradle.matchEventBroadcaster.broadcastMatchEvent(matchId, {
          type: "modification_requested",
          data: {
            jobId: job.id,
            changeDescription,
          },
        });

        return {
          success: true,
          jobId: job.id,
          message: "Modification plan started. This may take a few minutes...",
        };
      }),

    // Rollback last change to game version
    rollbackLastChange: protectedRouter
      .input(z.object({ gameId: z.number() }))
      .output(
        z.object({
          success: z.boolean(),
          message: z.string(),
        }),
      )
      .handler(async ({ input, context }) => {
        const { gameId } = input;

        // Create a user message for the rollback action
        const conversation =
          await context.cradle.conversationRepository.findOrCreateBuilderConversation(gameId);

        const userMessage = await context.cradle.messageRepository.createBuilderMessage({
          conversationId: conversation.id,
          userId: context.user.id,
          content: "Rollback latest change",
          metadata: { command: "rollback" },
        });

        // Broadcast the user message
        await context.cradle.matchEventBroadcaster.broadcastGameEvent(gameId, {
          type: "conversation_message",
          data: userMessage,
        });

        // Get current active game version
        const currentVersion =
          await context.cradle.gameVersionRepository.findLatestActiveByGameId(gameId);
        if (!currentVersion) {
          throw new Error(`No active game version found for game ID ${gameId}`);
        }

        // Find the changeset that resulted in the current version
        const changeset = await context.cradle.changesetRepository.findByResultGameVersionId(
          gameId,
          currentVersion.id,
        );

        if (!changeset) {
          throw new Error("Cannot rollback - no changeset found for this version");
        }

        // Get the source version to revert to
        const sourceVersion = await context.cradle.gameVersionRepository.findById(
          changeset.sourceGameVersionId,
        );

        if (!sourceVersion) {
          throw new Error(
            `Source version ${changeset.sourceGameVersionId} not found in changeset ${changeset.id}`,
          );
        }

        // Activate the source version
        await context.cradle.gameVersionRepository.activateVersion(sourceVersion.id, gameId);

        // Update any active matches to use the source version
        await context.cradle.matchRepository.updateGameVersionByGameId(gameId, sourceVersion.id);

        // Save AI response message in assistant chat
        await context.cradle.messageRepository.createLLMResponse(
          conversation.id,
          "I've reverted the game to the previous version.",
          {},
        );

        // Broadcast to game channel
        await context.cradle.matchEventBroadcaster.broadcastGameEvent(gameId, {
          type: "conversation_message",
          data: { message: "Game reverted to previous version" },
        });

        return {
          success: true,
          message: "Successfully reverted to previous game version",
        };
      }),

    reportNavigationAttempt: protectedRouter
      .input(REPORT_NAVIGATION_ATTEMPT_INPUT_SCHEMA)
      .output(REPORT_NAVIGATION_ATTEMPT_RESPONSE_SCHEMA)
      .handler(async ({ input }) => {
        void slack.notifyEngineeringAlerts({
          title: "Navigation Attempt Blocked",
          message: `A game attempted to call \`${input.api}\`, which is disabled in the iframe sandbox.`,
          service: "game-iframe",
          context: { matchId: input.matchId, api: input.api },
          severity: "warning",
        });
        return { success: true };
      }),
  }),
});
