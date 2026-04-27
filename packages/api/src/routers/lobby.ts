import { SYSTEM_OWNER_ID } from "@fifth-door/db";
import { logger } from "@fifth-door/logger";
import { listExampleGames as discoverExampleGames } from "@fifth-door/loom/compiler";
import {
  ADD_BOT_TO_LOBBY_INPUT_SCHEMA,
  ADD_LOCAL_PLAYER_INPUT_SCHEMA,
  BASIC_RESPONSE_SCHEMA,
  CHECK_DAILY_GAME_ELIGIBILITY_INPUT_SCHEMA,
  CHECK_DAILY_GAME_ELIGIBILITY_RESPONSE_SCHEMA,
  CREATE_LOBBY_INPUT_SCHEMA,
  GET_LOBBY_INPUT_SCHEMA,
  GET_LOBBY_PLAYERS_INPUT_SCHEMA,
  JOIN_LOBBY_INPUT_SCHEMA,
  JOIN_LOBBY_RESPONSE_SCHEMA,
  LEAVE_LOBBY_INPUT_SCHEMA,
  LOBBY_LIST_ITEM_SCHEMA,
  LOBBY_PLAYER_SCHEMA,
  LOBBY_SCHEMA,
  LOBBY_UPDATES_INPUT_SCHEMA,
  LOBBY_WITH_PLAYERS_SCHEMA,
  QUICK_START_INPUT_SCHEMA,
  QUICK_START_RESPONSE_SCHEMA,
  REMOVE_PLAYER_FROM_LOBBY_INPUT_SCHEMA,
  SET_LOBBY_READY_INPUT_SCHEMA,
  START_MATCH_FROM_LOBBY_INPUT_SCHEMA,
  START_MATCH_RESPONSE_SCHEMA,
} from "@fifth-door/schemas";
import {
  captureGameStartedEvent,
  generateBotUsername,
  getDailyGameTargetDate,
  Platform,
} from "@fifth-door/utils";
import { ORPCError } from "@orpc/server";
import { z } from "zod";
import { baseRouter, protectedRouter } from "../context";
import { isLaunchUser, LAUNCH_USER_GAME_LIMIT } from "../lib/launchUser";
import { createMatchWithLobby, startMatchFromExistingLobby } from "../services/LoomMatchService";

export const router = baseRouter.router({
  lobbies: baseRouter.router({
    // List all lobbies
    list: protectedRouter.output(z.array(LOBBY_LIST_ITEM_SCHEMA)).handler(async ({ context }) => {
      return await context.cradle.lobbyRepository.findAllWithGame();
    }),

    // Create new lobby (launch users cannot create lobbies)
    create: protectedRouter
      .input(CREATE_LOBBY_INPUT_SCHEMA)
      .output(LOBBY_SCHEMA)
      .handler(async ({ input, context }) => {
        if (isLaunchUser(context.user)) {
          throw new ORPCError("FORBIDDEN", {
            message: "Sign in to create a lobby",
            data: { code: "LAUNCH_USER_CANNOT_CREATE_LOBBY" },
          });
        }

        let game: Awaited<ReturnType<typeof context.cradle.gameRepository.findById>>;

        // Resolve gameId or slug to a game record
        if (input.gameId !== undefined) {
          game = await context.cradle.gameRepository.findById(input.gameId);
          if (!game) {
            throw new Error("Game not found");
          }
        } else if (input.slug) {
          game = await context.cradle.gameRepository.findBySlug(input.slug);

          if (!game) {
            // Discover example game info
            const exampleGames = await discoverExampleGames();
            const exampleGame = exampleGames.find((g) => g.slug === input.slug);

            if (!exampleGame) {
              throw new Error(`Example game not found: ${input.slug}`);
            }

            // Create minimal game record for this example
            const newGame = await context.cradle.gameRepository.create({
              slug: input.slug,
              title: exampleGame.name,
              subtitle: exampleGame.description?.overview ?? "",
              rulebook: "",
              manifest: {
                minPlayers: exampleGame.minPlayers,
                maxPlayers: exampleGame.maxPlayers,
                name: exampleGame.name,
              },
              ownerUserId: SYSTEM_OWNER_ID,
            });

            // Create a game version for this example
            await context.cradle.gameVersionRepository.createNextVersion(
              newGame.id,
              { files: null, engine: "loom" },
              true,
            );

            // Update manifest with full metadata
            await context.cradle.gameRepository.updateGameMetadata(newGame.id, {
              manifest: {
                minPlayers: exampleGame.minPlayers,
                maxPlayers: exampleGame.maxPlayers,
                name: exampleGame.name,
                description: exampleGame.description ?? undefined,
                leaderboardMode: exampleGame.leaderboardMode ?? undefined,
                playStyle: exampleGame.playStyle ?? undefined,
              },
            });
            game = await context.cradle.gameRepository.findBySlug(input.slug);
            logger.info("Created game record for example game lobby", {
              slug: input.slug,
              gameId: newGame.id,
            });
          }
        } else {
          throw new Error("Either gameId or slug must be provided");
        }

        if (!game) {
          throw new Error("Failed to resolve game");
        }

        // Create lobby (password generated automatically by repository)
        const lobby = await context.cradle.lobbyRepository.create({
          gameId: game.id,
          creatorUserId: context.user.id,
          name: input.name,
          minPlayers: game.manifest.minPlayers,
          maxPlayers: game.manifest.maxPlayers,
        });

        // Add creator as first player
        await context.cradle.lobbyPlayerRepository.addPlayer({
          lobbyId: lobby.id,
          userId: context.user.id,
          playerSlot: 1,
          playerType: "human",
        });

        return lobby;
      }),

    // Get current user's active lobbies
    current: baseRouter.output(z.array(LOBBY_WITH_PLAYERS_SCHEMA)).handler(async ({ context }) => {
      // Return empty array if no user (public route access)
      if (!context.user) {
        return [];
      }
      const lobbies = await context.cradle.lobbyRepository.findActiveByUserId(context.user.id);

      // Sign cover image URLs for each lobby's game
      const lobbiesWithSignedUrls = await Promise.all(
        lobbies.map(async (lobby) => ({
          ...lobby,
          game: {
            ...lobby.game,
            coverImageUrl: await context.cradle.s3Service.signUrlIfS3(
              lobby.game.coverImageUrl ?? null,
            ),
          },
        })),
      );

      return lobbiesWithSignedUrls;
    }),

    // Get lobby by ID
    getById: protectedRouter
      .input(GET_LOBBY_INPUT_SCHEMA)
      .output(LOBBY_WITH_PLAYERS_SCHEMA.nullable())
      .handler(async ({ input, context }) => {
        const lobby = await context.cradle.lobbyRepository.findByIdWithPlayers(input.id);
        if (!lobby) return null;

        // Check if user is a member of the lobby
        const userIsMember = lobby.players.some((player) => player.userId === context.user.id);

        // If not a member, require password
        if (!userIsMember) {
          if (!input.password || lobby.password !== input.password) {
            return null; // Return 404-like response for invalid password
          }
        }

        // Sign cover image URL
        return {
          ...lobby,
          game: {
            ...lobby.game,
            coverImageUrl: await context.cradle.s3Service.signUrlIfS3(
              lobby.game.coverImageUrl ?? null,
            ),
          },
        };
      }),

    // Join existing lobby (launch users have game limit)
    join: protectedRouter
      .input(JOIN_LOBBY_INPUT_SCHEMA)
      .output(JOIN_LOBBY_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        // Launch users have a game limit
        if (isLaunchUser(context.user)) {
          const gamesPlayed = await context.cradle.matchRepository.countMatchesByCreator(
            context.user.id,
          );
          if (gamesPlayed >= LAUNCH_USER_GAME_LIMIT) {
            return {
              success: false,
              message: "Sign in to continue playing",
            };
          }
        }

        const lobby = await context.cradle.lobbyRepository.findByIdWithPlayers(input.lobbyId);
        if (!lobby) {
          return {
            success: false,
            message: "Lobby not found",
          };
        }

        // Validate password
        if (lobby.password !== input.password) {
          return {
            success: false,
            message: "Invalid lobby password",
          };
        }

        if (lobby.status !== "waiting") {
          return {
            success: false,
            message: "Lobby is not accepting new players",
          };
        }

        if (lobby.players.length >= lobby.maxPlayers) {
          return {
            success: false,
            message: "Lobby is full",
          };
        }

        // Check if user is already a member
        const userIsMember = lobby.players.some((player) => player.userId === context.user.id);
        if (userIsMember) {
          return {
            success: true,
            message: "Already a member of this lobby",
            lobby: lobby,
          };
        }

        // Add player to lobby
        const nextSlot = await context.cradle.lobbyPlayerRepository.getNextAvailableSlot(
          input.lobbyId,
        );
        await context.cradle.lobbyPlayerRepository.addPlayer({
          lobbyId: input.lobbyId,
          userId: context.user.id,
          playerSlot: nextSlot,
          playerType: "human",
        });

        // Broadcast player join event
        await context.cradle.matchEventBroadcaster.broadcastLobbyEvent(input.lobbyId, {
          type: "player_joined",
          data: {
            playerId: nextSlot,
            userId: context.user.id,
            userName: context.user.name,
            playerType: "human",
          },
        });

        const updatedLobby = await context.cradle.lobbyRepository.findByIdWithPlayers(
          input.lobbyId,
        );

        return {
          success: true,
          message: "Successfully joined lobby",
          lobby: updatedLobby || undefined,
        };
      }),

    // Add AI bot to lobby
    addBot: protectedRouter
      .input(ADD_BOT_TO_LOBBY_INPUT_SCHEMA)
      .output(LOBBY_WITH_PLAYERS_SCHEMA.nullable())
      .handler(async ({ input, context }) => {
        const lobby = await context.cradle.lobbyRepository.findByIdWithPlayers(input.lobbyId);
        if (!lobby || lobby.creatorUserId !== context.user.id) {
          throw new Error("Not authorized to modify this lobby");
        }

        if (lobby.players.length >= lobby.maxPlayers) {
          throw new Error("Lobby is full");
        }

        const nextSlot = await context.cradle.lobbyPlayerRepository.getNextAvailableSlot(
          input.lobbyId,
        );

        const botUsername = generateBotUsername();

        await context.cradle.lobbyPlayerRepository.addPlayer({
          lobbyId: input.lobbyId,
          userId: null, // AI bot
          playerSlot: nextSlot,
          playerType: "bot",
          botUsername,
        });

        // Broadcast bot added event
        await context.cradle.matchEventBroadcaster.broadcastLobbyEvent(input.lobbyId, {
          type: "player_joined",
          data: {
            playerId: nextSlot,
            userId: null,
            userName: botUsername,
            playerType: "bot",
          },
        });

        return await context.cradle.lobbyRepository.findByIdWithPlayers(input.lobbyId);
      }),

    // Add local player to lobby (couch co-op)
    addLocal: protectedRouter
      .input(ADD_LOCAL_PLAYER_INPUT_SCHEMA)
      .output(LOBBY_WITH_PLAYERS_SCHEMA.nullable())
      .handler(async ({ input, context }) => {
        const lobby = await context.cradle.lobbyRepository.findByIdWithPlayers(input.lobbyId);
        if (!lobby || lobby.creatorUserId !== context.user.id) {
          throw new Error("Not authorized to modify this lobby");
        }

        if (lobby.players.length >= lobby.maxPlayers) {
          throw new Error("Lobby is full");
        }

        const nextSlot = await context.cradle.lobbyPlayerRepository.getNextAvailableSlot(
          input.lobbyId,
        );

        const localPlayerName = `Player ${nextSlot}`;

        await context.cradle.lobbyPlayerRepository.addPlayer({
          lobbyId: input.lobbyId,
          userId: null,
          playerSlot: nextSlot,
          playerType: "local",
          botUsername: localPlayerName,
        });

        // Broadcast local player added event
        await context.cradle.matchEventBroadcaster.broadcastLobbyEvent(input.lobbyId, {
          type: "player_joined",
          data: {
            playerId: nextSlot,
            userId: null,
            userName: localPlayerName,
            playerType: "local",
          },
        });

        return await context.cradle.lobbyRepository.findByIdWithPlayers(input.lobbyId);
      }),

    // Remove player/bot from lobby
    removePlayer: protectedRouter
      .input(REMOVE_PLAYER_FROM_LOBBY_INPUT_SCHEMA)
      .output(LOBBY_WITH_PLAYERS_SCHEMA.nullable())
      .handler(async ({ input, context }) => {
        const lobby = await context.cradle.lobbyRepository.findByIdWithPlayers(input.lobbyId);
        if (!lobby || lobby.creatorUserId !== context.user.id) {
          throw new Error("Not authorized to modify this lobby");
        }

        await context.cradle.lobbyPlayerRepository.removePlayer(input.lobbyId, input.playerSlot);

        const updatedLobby = await context.cradle.lobbyRepository.findByIdWithPlayers(
          input.lobbyId,
        );

        await context.cradle.matchEventBroadcaster.broadcastLobbyEvent(input.lobbyId, {
          type: "player_left",
          data: {
            playerSlot: input.playerSlot,
            players: updatedLobby?.players || [],
          },
        });

        return updatedLobby;
      }),

    // Toggle ready status
    setReady: protectedRouter
      .input(SET_LOBBY_READY_INPUT_SCHEMA)
      .output(LOBBY_WITH_PLAYERS_SCHEMA.nullable())
      .handler(async ({ input, context }) => {
        await context.cradle.lobbyPlayerRepository.setReady(
          input.lobbyId,
          context.user.id,
          input.isReady,
        );

        // Broadcast ready status change to all lobby subscribers
        await context.cradle.matchEventBroadcaster.broadcastLobbyEvent(input.lobbyId, {
          type: "player_ready_changed",
          data: {
            userId: context.user.id,
            isReady: input.isReady,
          },
        });

        return await context.cradle.lobbyRepository.findByIdWithPlayers(input.lobbyId);
      }),

    // Start match from lobby
    startMatch: protectedRouter
      .input(START_MATCH_FROM_LOBBY_INPUT_SCHEMA)
      .output(START_MATCH_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const lobby = await context.cradle.lobbyRepository.findByIdWithPlayers(input.lobbyId);

        // Validate conditions
        if (!lobby || lobby.creatorUserId !== context.user.id) {
          return {
            success: false,
            message: "Not authorized to start this lobby",
          };
        }

        if (lobby.players.length < lobby.minPlayers) {
          return {
            success: false,
            message: `Need at least ${lobby.minPlayers} players`,
          };
        }

        // All players are automatically ready when they join, so no need to check readiness

        // Get game to check published version and play style
        const game = await context.cradle.gameRepository.findById(lobby.gameId);
        if (!game) {
          return {
            success: false,
            message: "Game not found",
          };
        }

        // Apply default parameters based on play style
        const gameParameters = input.gameParameters || {};
        if (game.manifest.playStyle === "daily" && !gameParameters.targetDate) {
          gameParameters.targetDate = getDailyGameTargetDate();
        }

        logger.info("[startMatch] Game parameters prepared", {
          playStyle: game.manifest.playStyle,
          gameParameters,
          hasInputParams: !!input.gameParameters,
        });

        // Check eligibility for daily games
        if (game.manifest.playStyle === "daily") {
          const eligibility = await context.cradle.matchmakingService.canStartMatch(
            context.user.id,
            lobby.gameId,
            game.manifest.playStyle,
            gameParameters,
          );

          logger.info("[startMatch] Eligibility check result", {
            userId: context.user.id,
            gameId: lobby.gameId,
            targetDate: gameParameters.targetDate,
            allowed: eligibility.allowed,
            reason: eligibility.reason,
          });

          if (!eligibility.allowed) {
            return {
              success: false,
              message: eligibility.reason || "Cannot start match",
            };
          }
        }

        try {
          const deps = {
            gameVersionRepository: context.cradle.gameVersionRepository,
            lobbyRepository: context.cradle.lobbyRepository,
            lobbyPlayerRepository: context.cradle.lobbyPlayerRepository,
            matchRepository: context.cradle.matchRepository,
            assetRepository: context.cradle.assetRepository,
            simulator: context.cradle.simulator,
            s3Service: context.cradle.s3Service,
            redis: context.cradle.redis,
            botTrigger: context.cradle.botTrigger,
            matchEventBroadcaster: context.cradle.matchEventBroadcaster,
          };

          const { matchId } = await startMatchFromExistingLobby(deps, {
            lobbyId: lobby.id,
            lobbyTitle: lobby.game?.title || "Unknown Game",
            lobbyPlayerCount: lobby.players.length,
            game,
            gameParameters,
          });

          captureGameStartedEvent({
            distinctId: context.user.id.toString(),
            matchId,
            gameSlug: game.slug,
            platform: Platform.WEB,
          });

          return {
            success: true,
            message: "Match started successfully",
            matchId,
          };
        } catch (error) {
          if (error instanceof ORPCError && error.code === "BAD_REQUEST") {
            return { success: false, message: error.message };
          }
          logger.error("Error starting match from lobby:", error);
          return {
            success: false,
            message: "Failed to start match",
          };
        }
      }),

    // Quick start - create lobby with bots and start immediately (launch users have game limit)
    quickStart: protectedRouter
      .input(QUICK_START_INPUT_SCHEMA)
      .output(QUICK_START_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        try {
          // Launch users have a game limit
          if (isLaunchUser(context.user)) {
            const gamesPlayed = await context.cradle.matchRepository.countMatchesByCreator(
              context.user.id,
            );
            if (gamesPlayed >= LAUNCH_USER_GAME_LIMIT) {
              return {
                success: false,
                matchId: null,
                message: "Sign in to continue playing",
              };
            }
          }

          // Get game details
          const game = await context.cradle.gameRepository.findById(input.gameId);
          if (!game) {
            return {
              success: false,
              matchId: null,
              message: "Game not found",
            };
          }

          // Apply default parameters based on play style
          const gameParameters = input.gameParameters || {};
          if (game.manifest.playStyle === "daily" && !gameParameters.targetDate) {
            gameParameters.targetDate = getDailyGameTargetDate();
          }

          logger.info("[quickStart] Game parameters prepared", {
            playStyle: game.manifest.playStyle,
            gameParameters,
            hasInputParams: !!input.gameParameters,
          });

          // Check eligibility for daily games
          if (game.manifest.playStyle === "daily") {
            const eligibility = await context.cradle.matchmakingService.canStartMatch(
              context.user.id,
              input.gameId,
              game.manifest.playStyle,
              gameParameters,
            );

            logger.info("[quickStart] Eligibility check result", {
              userId: context.user.id,
              gameId: input.gameId,
              targetDate: gameParameters.targetDate,
              allowed: eligibility.allowed,
              reason: eligibility.reason,
            });

            if (!eligibility.allowed) {
              return {
                success: false,
                matchId: null,
                message: eligibility.reason || "Cannot start match",
              };
            }
          }

          const result = await createMatchWithLobby(
            {
              gameVersionRepository: context.cradle.gameVersionRepository,
              lobbyRepository: context.cradle.lobbyRepository,
              lobbyPlayerRepository: context.cradle.lobbyPlayerRepository,
              matchRepository: context.cradle.matchRepository,
              assetRepository: context.cradle.assetRepository,
              simulator: context.cradle.simulator,
              s3Service: context.cradle.s3Service,
              redis: context.cradle.redis,
              botTrigger: context.cradle.botTrigger,
              matchEventBroadcaster: context.cradle.matchEventBroadcaster,
            },
            {
              game,
              versionSource: "published",
              userId: context.user.id,
              username: context.user.username,
              playerCount: game.manifest.minPlayers,
              targetDate: gameParameters.targetDate as string | undefined,
            },
          );

          captureGameStartedEvent({
            distinctId: context.user.id.toString(),
            matchId: result.matchId,
            gameSlug: game.slug,
            platform: Platform.WEB,
          });

          return {
            success: true,
            matchId: result.matchId,
          };
        } catch (error) {
          logger.error("Error in quick start:", error);
          return {
            success: false,
            matchId: null,
            message: "Failed to quick start match",
          };
        }
      }),

    // Leave lobby
    leave: protectedRouter
      .input(LEAVE_LOBBY_INPUT_SCHEMA)
      .output(BASIC_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const lobby = await context.cradle.lobbyRepository.findByIdWithPlayers(input.lobbyId);
        if (!lobby) {
          return {
            success: false,
            message: "Lobby not found",
          };
        }

        // If user is the creator and there are other players, transfer ownership or cancel lobby
        if (lobby.creatorUserId === context.user.id && lobby.players.length > 1) {
          // For now, just cancel the lobby when creator leaves
          await context.cradle.lobbyRepository.updateStatus(input.lobbyId, "waiting");
        }

        // Remove player from lobby
        const removed = await context.cradle.lobbyPlayerRepository.removePlayerByUser(
          input.lobbyId,
          context.user.id,
        );

        if (!removed) {
          return {
            success: false,
            message: "You are not in this lobby",
          };
        }

        const updatedLobby = await context.cradle.lobbyRepository.findByIdWithPlayers(
          input.lobbyId,
        );

        // Broadcast player leave event with updated player list
        await context.cradle.matchEventBroadcaster.broadcastLobbyEvent(input.lobbyId, {
          type: "player_left",
          data: {
            userId: context.user.id,
            userName: context.user.name,
            players: updatedLobby?.players || [],
          },
        });

        return {
          success: true,
          message: "Successfully left lobby",
        };
      }),

    // Get lobby players
    getPlayers: protectedRouter
      .input(GET_LOBBY_PLAYERS_INPUT_SCHEMA)
      .output(LOBBY_PLAYER_SCHEMA.array())
      .handler(async ({ input, context }) => {
        return await context.cradle.lobbyPlayerRepository.getPlayersByLobby(input.lobbyId);
      }),

    // Server-Sent Events for real-time lobby updates
    lobbyUpdates: protectedRouter.input(LOBBY_UPDATES_INPUT_SCHEMA).handler(async function* ({
      input,
      context,
      signal,
    }) {
      const { lobbyId } = input;

      // Event queue with promise-based waiting (no polling)
      const eventQueue: Array<unknown> = [];
      let resolveWaiting: (() => void) | null = null;
      let unsubscribe: (() => void) | null = null;

      // Subscribe to Redis events for this lobby
      try {
        unsubscribe = await context.cradle.matchEventBroadcaster.subscribe(
          `lobby:${lobbyId}`,
          (event: unknown) => {
            eventQueue.push(event);
            // Wake up the waiting generator if it's blocked
            if (resolveWaiting) {
              resolveWaiting();
              resolveWaiting = null;
            }
          },
        );

        // Send initial connection event
        const initialEvent = {
          type: "connection",
          data: { status: "connected" },
          lobbyId,
          timestamp: new Date().toISOString(),
        };
        yield initialEvent;

        // Keep the generator alive and yield events as they come
        while (!signal?.aborted) {
          if (eventQueue.length > 0) {
            const event = eventQueue.shift();
            yield event;
          } else {
            // Wait for next event or abort signal (no polling)
            await Promise.race([
              new Promise<void>((resolve) => {
                resolveWaiting = resolve;
              }),
              new Promise<void>((resolve) => {
                if (signal) {
                  signal.addEventListener("abort", () => resolve(), { once: true });
                }
              }),
            ]);
          }
        }
      } catch (error) {
        logger.error(`❌ [SSE] Error in generator for lobby ${lobbyId}:`, error);
        throw error;
      } finally {
        if (unsubscribe) {
          unsubscribe();
        }
      }
    }),

    // Check if user can play a daily game on a specific date
    checkDailyGameEligibility: protectedRouter
      .input(CHECK_DAILY_GAME_ELIGIBILITY_INPUT_SCHEMA)
      .output(CHECK_DAILY_GAME_ELIGIBILITY_RESPONSE_SCHEMA)
      .handler(async ({ input, context }) => {
        const game = await context.cradle.gameRepository.findById(input.gameId);

        if (!game) {
          return {
            canPlay: false,
            reason: "Game not found",
          };
        }

        // Non-daily games can always be played
        if (game.manifest.playStyle !== "daily") {
          return { canPlay: true };
        }

        // Check daily game eligibility
        const eligibility = await context.cradle.matchmakingService.canStartMatch(
          context.user.id,
          input.gameId,
          game.manifest.playStyle,
          { targetDate: input.date },
        );

        return {
          canPlay: eligibility.allowed,
          reason: eligibility.reason,
          matchStatus: eligibility.matchStatus,
        };
      }),
  }),
});
