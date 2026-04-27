import type { ChannelSpec } from "@fifth-door/schemas";
import { ORPCError } from "@orpc/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  type ChannelValidationContext,
  resolveInitialStreamEventId,
  validateChannelAccess,
} from "./events";

describe("SSE Channel Validation", () => {
  const mockUserId = "user-123";
  const mockOtherUserId = "user-456";

  const mockMatchRepository = {
    findByIdWithLobby: vi.fn(),
  };

  const mockLobbyRepository = {
    findByIdWithPlayers: vi.fn(),
  };

  const mockGameRepository = {
    findById: vi.fn(),
  };

  const mockConversationRepository = {
    findByPublicId: vi.fn(),
  };

  const mockCradle = {
    matchRepository: mockMatchRepository,
    lobbyRepository: mockLobbyRepository,
    gameRepository: mockGameRepository,
    conversationRepository: mockConversationRepository,
  };

  const createContext = (userId: string, isAdmin = false): ChannelValidationContext => ({
    cradle: mockCradle as unknown as ChannelValidationContext["cradle"],
    userId,
    isAdmin,
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("match-player channel", () => {
    it("should allow access when user owns the player (by playerSlot)", async () => {
      const spec: ChannelSpec = { type: "match-player", id: 1, playerSlot: 1 };
      mockMatchRepository.findByIdWithLobby.mockResolvedValue({
        id: 1,
        lobby: {
          players: [
            { id: 100, playerSlot: 1, userId: mockUserId },
            { id: 101, playerSlot: 2, userId: mockOtherUserId },
          ],
        },
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).resolves.toBeUndefined();
    });

    it("should reject access when user does not own the player", async () => {
      const spec: ChannelSpec = { type: "match-player", id: 1, playerSlot: 2 };
      mockMatchRepository.findByIdWithLobby.mockResolvedValue({
        id: 1,
        lobby: {
          players: [
            { id: 100, playerSlot: 1, userId: mockUserId },
            { id: 101, playerSlot: 2, userId: mockOtherUserId },
          ],
        },
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toThrow(
        ORPCError,
      );
      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("should allow access for example matches (no userIds)", async () => {
      const spec: ChannelSpec = { type: "match-player", id: 1, playerSlot: 1 };
      mockMatchRepository.findByIdWithLobby.mockResolvedValue({
        id: 1,
        lobby: {
          players: [{ id: 100, playerSlot: 1, userId: null }],
        },
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).resolves.toBeUndefined();
    });

    it("should allow access when user has another player in lobby but accessing player without userId", async () => {
      const spec: ChannelSpec = { type: "match-player", id: 1, playerSlot: 2 };
      mockMatchRepository.findByIdWithLobby.mockResolvedValue({
        id: 1,
        lobby: {
          players: [
            { id: 100, playerSlot: 1, userId: mockUserId },
            { id: 101, playerSlot: 2, userId: null },
          ],
        },
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).resolves.toBeUndefined();
    });

    it("should reject access when player slot does not exist", async () => {
      const spec: ChannelSpec = { type: "match-player", id: 1, playerSlot: 99 };
      mockMatchRepository.findByIdWithLobby.mockResolvedValue({
        id: 1,
        lobby: {
          players: [{ id: 100, playerSlot: 1, userId: mockUserId }],
        },
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toThrow(
        ORPCError,
      );
    });

    it("should throw NOT_FOUND when match does not exist", async () => {
      const spec: ChannelSpec = { type: "match-player", id: 999, playerSlot: 1 };
      mockMatchRepository.findByIdWithLobby.mockResolvedValue(null);

      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });

    it("should throw BAD_REQUEST when playerId is missing", async () => {
      const spec: ChannelSpec = { type: "match-player", id: 1 } as ChannelSpec;

      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toMatchObject({
        code: "BAD_REQUEST",
      });
    });
  });

  describe("match channel", () => {
    it("should allow access when user is a member of the match", async () => {
      const spec: ChannelSpec = { type: "match", id: 1 };
      mockMatchRepository.findByIdWithLobby.mockResolvedValue({
        id: 1,
        lobby: {
          players: [
            { id: 100, userId: mockUserId },
            { id: 101, userId: mockOtherUserId },
          ],
        },
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).resolves.toBeUndefined();
    });

    it("should reject access when user is not a member", async () => {
      const spec: ChannelSpec = { type: "match", id: 1 };
      mockMatchRepository.findByIdWithLobby.mockResolvedValue({
        id: 1,
        lobby: {
          players: [{ id: 100, userId: mockOtherUserId }],
        },
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("should allow access for example matches (no userIds)", async () => {
      const spec: ChannelSpec = { type: "match", id: 1 };
      mockMatchRepository.findByIdWithLobby.mockResolvedValue({
        id: 1,
        lobby: {
          players: [
            { id: 100, userId: null },
            { id: 101, userId: null },
          ],
        },
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).resolves.toBeUndefined();
    });

    it("should throw NOT_FOUND when match does not exist", async () => {
      const spec: ChannelSpec = { type: "match", id: 999 };
      mockMatchRepository.findByIdWithLobby.mockResolvedValue(null);

      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
  });

  describe("lobby channel", () => {
    it("should allow access when user is a member of the lobby", async () => {
      const spec: ChannelSpec = { type: "lobby", id: 1 };
      mockLobbyRepository.findByIdWithPlayers.mockResolvedValue({
        id: 1,
        players: [
          { id: 100, userId: mockUserId },
          { id: 101, userId: mockOtherUserId },
        ],
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).resolves.toBeUndefined();
    });

    it("should reject access when user is not a member", async () => {
      const spec: ChannelSpec = { type: "lobby", id: 1 };
      mockLobbyRepository.findByIdWithPlayers.mockResolvedValue({
        id: 1,
        players: [{ id: 100, userId: mockOtherUserId }],
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("should allow access for example lobbies (no userIds)", async () => {
      const spec: ChannelSpec = { type: "lobby", id: 1 };
      mockLobbyRepository.findByIdWithPlayers.mockResolvedValue({
        id: 1,
        players: [
          { id: 100, userId: null },
          { id: 101, userId: null },
        ],
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).resolves.toBeUndefined();
    });

    it("should throw NOT_FOUND when lobby does not exist", async () => {
      const spec: ChannelSpec = { type: "lobby", id: 999 };
      mockLobbyRepository.findByIdWithPlayers.mockResolvedValue(null);

      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
  });

  describe("game channel", () => {
    it("should allow access when user owns the game", async () => {
      const spec: ChannelSpec = { type: "game", id: 1 };
      mockGameRepository.findById.mockResolvedValue({
        id: 1,
        ownerUserId: mockUserId,
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).resolves.toBeUndefined();
    });

    it("should reject access when user does not own the game", async () => {
      const spec: ChannelSpec = { type: "game", id: 1 };
      mockGameRepository.findById.mockResolvedValue({
        id: 1,
        ownerUserId: mockOtherUserId,
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("should throw NOT_FOUND when game does not exist", async () => {
      const spec: ChannelSpec = { type: "game", id: 999 };
      mockGameRepository.findById.mockResolvedValue(null);

      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
  });

  describe("agent-session channel", () => {
    it("should allow access when user owns the session", async () => {
      const spec: ChannelSpec = { type: "agent-session", id: "session-1" };
      mockConversationRepository.findByPublicId.mockResolvedValue({
        id: 1,
        metadata: { userId: mockUserId },
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).resolves.toBeUndefined();
    });

    it("should reject access when user does not own the session", async () => {
      const spec: ChannelSpec = { type: "agent-session", id: "session-1" };
      mockConversationRepository.findByPublicId.mockResolvedValue({
        id: 1,
        metadata: { userId: mockOtherUserId },
      });

      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("should allow access when user is an admin", async () => {
      const spec: ChannelSpec = { type: "agent-session", id: "session-1" };
      mockConversationRepository.findByPublicId.mockResolvedValue({
        id: 1,
        metadata: { userId: mockOtherUserId },
      });

      await expect(
        validateChannelAccess(spec, createContext(mockUserId, true)),
      ).resolves.toBeUndefined();
    });

    it("should throw NOT_FOUND when session does not exist", async () => {
      const spec: ChannelSpec = { type: "agent-session", id: "missing-session" };
      mockConversationRepository.findByPublicId.mockResolvedValue(null);

      await expect(validateChannelAccess(spec, createContext(mockUserId))).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
  });
});

describe("resolveInitialStreamEventId", () => {
  it("uses resume event id when provided", async () => {
    const redis = {
      xrevrange: vi.fn(),
    };

    const eventId = await resolveInitialStreamEventId(
      redis as unknown as ChannelValidationContext["cradle"]["redis"],
      "stream:agent:session:1",
      "1745073742418-0",
    );

    expect(eventId).toBe("1745073742418-0");
    expect(redis.xrevrange).not.toHaveBeenCalled();
  });

  it("uses latest stream id when stream exists", async () => {
    const redis = {
      xrevrange: vi.fn().mockResolvedValue([["1745073742418-0", ["payload", "{}"]]]),
    };

    const eventId = await resolveInitialStreamEventId(
      redis as unknown as ChannelValidationContext["cradle"]["redis"],
      "stream:agent:session:1",
    );

    expect(eventId).toBe("1745073742418-0");
    expect(redis.xrevrange).toHaveBeenCalledWith("stream:agent:session:1", "+", "-", "COUNT", 1);
  });

  it("starts from 0-0 when stream is empty", async () => {
    const redis = {
      xrevrange: vi.fn().mockResolvedValue([]),
    };

    const eventId = await resolveInitialStreamEventId(
      redis as unknown as ChannelValidationContext["cradle"]["redis"],
      "stream:agent:session:2",
    );

    expect(eventId).toBe("0-0");
  });

  it("falls back to $ when cursor lookup fails", async () => {
    const redis = {
      xrevrange: vi.fn().mockRejectedValue(new Error("redis unavailable")),
    };

    const eventId = await resolveInitialStreamEventId(
      redis as unknown as ChannelValidationContext["cradle"]["redis"],
      "stream:agent:session:3",
    );

    expect(eventId).toBe("$");
  });
});
