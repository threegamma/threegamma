import { call } from "@orpc/server";
import { describe, expect } from "vitest";
import { router } from "./routers/index";
import { integrationTest } from "./test-utils";

describe("Lobby API", () => {
  integrationTest(
    "should create lobby and auto-join creator as player 1",
    async ({ container, createTestUser, createTestGame }) => {
      // Create test user
      const user = await createTestUser({
        id: "test-user-id",
        email: "test@fifthdoor.com",
        name: "Test User",
      });

      // Create a game first
      const game = await createTestGame({
        ownerUserId: user.id,
      });

      // Create lobby using server-side client
      const lobby = await call(
        router.lobbies.create,
        {
          gameId: game.id,
          name: "Test Lobby",
        },
        {
          context: {
            cradle: container.cradle,
            user,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      expect(lobby.name).toBe("Test Lobby");
      expect(lobby.gameId).toBe(game.id);
      expect(lobby.status).toBe("waiting");
      expect(lobby.creatorUserId).toBe(user.id);

      // Verify creator is player 1
      const players = await call(
        router.lobbies.getPlayers,
        {
          lobbyId: lobby.id,
        },
        {
          context: {
            cradle: container.cradle,
            user,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      expect(players).toHaveLength(1);
      expect(players[0].userId).toBe(user.id);
      expect(players[0].playerSlot).toBe(1);
    },
  );

  integrationTest(
    "should allow user to be in multiple lobbies",
    async ({ container, createTestUser, createTestGame }) => {
      // Create test user
      const user = await createTestUser({
        id: "test-user-id",
        email: "test@fifthdoor.com",
        name: "Test User",
      });

      // Setup games and lobbies
      const game1 = await createTestGame({
        ownerUserId: user.id,
      });

      const game2 = await createTestGame({
        ownerUserId: user.id,
      });

      // Create first lobby
      const lobby1 = await call(
        router.lobbies.create,
        {
          gameId: game1.id,
          name: "First Lobby",
        },
        {
          context: {
            cradle: container.cradle,
            user,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      // Create second lobby - user should be able to create multiple lobbies
      const lobby2 = await call(
        router.lobbies.create,
        {
          gameId: game2.id,
          name: "Second Lobby",
        },
        {
          context: {
            cradle: container.cradle,
            user,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      // Verify user is in both lobbies
      const currentLobbies = await call(router.lobbies.current, undefined, {
        context: {
          cradle: container.cradle,
          user,
          requestId: "test",
          clientIp: "127.0.0.1",
        },
      });

      expect(currentLobbies).toHaveLength(2);
      expect(currentLobbies.some((l) => l.id === lobby1.id)).toBe(true);
      expect(currentLobbies.some((l) => l.id === lobby2.id)).toBe(true);
    },
  );

  integrationTest(
    "should allow creator to leave lobby",
    async ({ container, createTestUser, createTestGame }) => {
      // Create test user
      const user = await createTestUser({
        id: "test-user-id",
        email: "test@fifthdoor.com",
        name: "Test User",
      });

      // Setup game and lobby
      const game = await createTestGame({
        ownerUserId: user.id,
      });

      // Create lobby using server-side client
      const lobby = await call(
        router.lobbies.create,
        {
          gameId: game.id,
          name: "Test Lobby",
        },
        {
          context: {
            cradle: container.cradle,
            user,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      // Creator leaves their own lobby
      const leaveResult = await call(
        router.lobbies.leave,
        {
          lobbyId: lobby.id,
        },
        {
          context: {
            cradle: container.cradle,
            user,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      expect(leaveResult.success).toBe(true);

      // Verify players list is now empty (since the creator left)
      const players = await call(
        router.lobbies.getPlayers,
        {
          lobbyId: lobby.id,
        },
        {
          context: {
            cradle: container.cradle,
            user,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      expect(players).toHaveLength(0); // Lobby should be empty after creator leaves
    },
  );

  integrationTest(
    "should list all lobbies",
    async ({ container, createTestUser, createTestGame }) => {
      // Create test user
      const user = await createTestUser({
        id: "test-user-id",
        email: "test@fifthdoor.com",
        name: "Test User",
      });

      // Create a game first
      const game = await createTestGame({
        ownerUserId: user.id,
      });

      // Create a lobby
      await call(
        router.lobbies.create,
        {
          gameId: game.id,
          name: "Test Lobby",
        },
        {
          context: {
            cradle: container.cradle,
            user,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      // List lobbies
      const lobbies = await call(router.lobbies.list, undefined, {
        context: {
          cradle: container.cradle,
          user,
          requestId: "test",
          clientIp: "127.0.0.1",
        },
      });

      expect(Array.isArray(lobbies)).toBe(true);
      expect(lobbies).toHaveLength(1);
      expect(lobbies[0].game.title).toBe("Test Game 1");
      expect(lobbies[0].game.slug).toBe("test-game-1");
    },
  );

  integrationTest(
    "should get current user's active lobbies",
    async ({ container, createTestUser, createTestGame }) => {
      // Create test user
      const user = await createTestUser({
        id: "test-user-id",
        email: "test@fifthdoor.com",
        name: "Test User",
      });

      // Initially no active lobbies
      const initialLobbies = await call(router.lobbies.current, undefined, {
        context: {
          cradle: container.cradle,
          user,
          requestId: "test",
          clientIp: "127.0.0.1",
        },
      });

      expect(initialLobbies).toEqual([]);

      // Create a game and lobby
      const game = await createTestGame({
        ownerUserId: user.id,
      });

      await call(
        router.lobbies.create,
        {
          gameId: game.id,
          name: "Test Lobby",
        },
        {
          context: {
            cradle: container.cradle,
            user,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      // Now should have active lobbies
      const currentLobbies = await call(router.lobbies.current, undefined, {
        context: {
          cradle: container.cradle,
          user,
          requestId: "test",
          clientIp: "127.0.0.1",
        },
      });

      expect(currentLobbies).toHaveLength(1);
      expect(currentLobbies[0].name).toBe("Test Lobby");
      expect(currentLobbies[0].players).toHaveLength(1);
    },
  );

  integrationTest(
    "should get lobby by ID as member",
    async ({ container, createTestUser, createTestGame }) => {
      // Create test user
      const user = await createTestUser({
        id: "test-user-id",
        email: "test@fifthdoor.com",
        name: "Test User",
      });

      // Create a game and lobby
      const game = await createTestGame({
        ownerUserId: user.id,
      });

      // Create lobby using server-side client
      const lobby = await call(
        router.lobbies.create,
        {
          gameId: game.id,
          name: "Test Lobby",
        },
        {
          context: {
            cradle: container.cradle,
            user,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      // Get lobby by ID (as member, no password needed)
      const retrievedLobby = await call(
        router.lobbies.getById,
        {
          id: lobby.id,
        },
        {
          context: {
            cradle: container.cradle,
            user,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      expect(retrievedLobby).not.toBeNull();
      if (retrievedLobby) {
        expect(retrievedLobby.name).toBe("Test Lobby");
        expect(retrievedLobby.players).toHaveLength(1);
      }
    },
  );

  integrationTest(
    "should allow another user to join via password",
    async ({ container, createTestUser, createTestGame }) => {
      const creator = await createTestUser({
        id: "creator-id",
        email: "creator@fifthdoor.com",
        name: "Creator",
      });

      const joiner = await createTestUser({
        id: "joiner-id",
        email: "joiner@fifthdoor.com",
        name: "Joiner",
      });

      const game = await createTestGame({
        ownerUserId: creator.id,
      });

      const lobby = await call(
        router.lobbies.create,
        { gameId: game.id, name: "Test Lobby" },
        {
          context: {
            cradle: container.cradle,
            user: creator,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      // Joiner joins with password
      const joinResult = await call(
        router.lobbies.join,
        { lobbyId: lobby.id, password: lobby.password },
        {
          context: {
            cradle: container.cradle,
            user: joiner,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      expect(joinResult.success).toBe(true);
      expect(joinResult.lobby).not.toBeNull();

      // Verify both players are in the lobby
      const players = await call(
        router.lobbies.getPlayers,
        { lobbyId: lobby.id },
        {
          context: {
            cradle: container.cradle,
            user: creator,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      expect(players).toHaveLength(2);
      expect(players.find((p) => p.userId === creator.id)?.playerSlot).toBe(1);
      expect(players.find((p) => p.userId === joiner.id)?.playerSlot).toBe(2);
    },
  );

  integrationTest(
    "should add bot to lobby",
    async ({ container, createTestUser, createTestGame }) => {
      const user = await createTestUser({
        id: "test-user-id",
        email: "test@fifthdoor.com",
        name: "Test User",
      });

      const game = await createTestGame({
        ownerUserId: user.id,
      });

      const lobby = await call(
        router.lobbies.create,
        { gameId: game.id, name: "Test Lobby" },
        { context: { cradle: container.cradle, user, requestId: "test", clientIp: "127.0.0.1" } },
      );

      // Add a bot - returns the updated lobby with players
      const updatedLobby = await call(
        router.lobbies.addBot,
        { lobbyId: lobby.id },
        { context: { cradle: container.cradle, user, requestId: "test", clientIp: "127.0.0.1" } },
      );

      expect(updatedLobby).not.toBeNull();
      expect(updatedLobby?.players).toHaveLength(2);
      const botPlayer = updatedLobby?.players.find((p) => p.playerType === "bot");
      expect(botPlayer).toBeDefined();
      expect(botPlayer?.playerSlot).toBe(2);
    },
  );

  integrationTest(
    "should reject startMatch when not enough players",
    async ({ container, createTestUser, createTestGame }) => {
      const user = await createTestUser({
        id: "test-user-id",
        email: "test@fifthdoor.com",
        name: "Test User",
      });

      const game = await createTestGame({
        ownerUserId: user.id,
        minPlayers: 2,
        maxPlayers: 4,
      });

      const lobby = await call(
        router.lobbies.create,
        { gameId: game.id, name: "Test Lobby" },
        { context: { cradle: container.cradle, user, requestId: "test", clientIp: "127.0.0.1" } },
      );

      // Try to start without enough players (only 1 player, need 2)
      const startResult = await call(
        router.lobbies.startMatch,
        { lobbyId: lobby.id },
        { context: { cradle: container.cradle, user, requestId: "test", clientIp: "127.0.0.1" } },
      );

      expect(startResult.success).toBe(false);
      expect(startResult.message).toBe("Need at least 2 players");
    },
  );

  integrationTest(
    "should reject startMatch for non-creator",
    async ({ container, createTestUser, createTestGame }) => {
      const creator = await createTestUser({
        id: "creator-id",
        email: "creator@fifthdoor.com",
        name: "Creator",
      });

      const otherUser = await createTestUser({
        id: "other-id",
        email: "other@fifthdoor.com",
        name: "Other User",
      });

      const game = await createTestGame({
        ownerUserId: creator.id,
      });

      const lobby = await call(
        router.lobbies.create,
        { gameId: game.id, name: "Test Lobby" },
        {
          context: {
            cradle: container.cradle,
            user: creator,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      // Other user tries to start the match
      const startResult = await call(
        router.lobbies.startMatch,
        { lobbyId: lobby.id },
        {
          context: {
            cradle: container.cradle,
            user: otherUser,
            requestId: "test",
            clientIp: "127.0.0.1",
          },
        },
      );

      expect(startResult.success).toBe(false);
      expect(startResult.message).toBe("Not authorized to start this lobby");
    },
  );
});
