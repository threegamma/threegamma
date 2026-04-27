import {
  DISMISS_GAME_INVITE_SCHEMA,
  FRIEND_LIST_SCHEMA,
  FRIEND_REQUEST_ACTION_SCHEMA,
  FRIEND_REQUEST_RESULT_SCHEMA,
  GAME_INVITE_SCHEMA,
  INCOMING_FRIEND_REQUEST_SCHEMA,
  LOOKUP_BY_CODE_INPUT_SCHEMA,
  OUTGOING_FRIEND_REQUEST_SCHEMA,
  REMOVE_FRIEND_SCHEMA,
  SEND_FRIEND_REQUEST_SCHEMA,
  SEND_GAME_INVITE_SCHEMA,
  USER_BY_CODE_SCHEMA,
  USER_CODE_SCHEMA,
} from "@fifth-door/schemas";
import { ORPCError } from "@orpc/server";
import { z } from "zod";
import { protectedRouter } from "../context";
import { throwUserFacingError } from "../errors";

export const friendsRouter = protectedRouter.router({
  getMyCode: protectedRouter.output(USER_CODE_SCHEMA).handler(async ({ context }) => {
    const userId = context.user.id;
    const user = await context.cradle.userRepository.findById(userId);
    if (!user) throw new Error("User not found");

    if (user.code) {
      return { code: user.code };
    }

    const code = await context.cradle.userRepository.assignCode(userId);
    return { code };
  }),

  lookupByCode: protectedRouter
    .input(LOOKUP_BY_CODE_INPUT_SCHEMA)
    .output(USER_BY_CODE_SCHEMA)
    .handler(async ({ input, context }) => {
      const user = await context.cradle.userRepository.findByCode(input.code);
      if (!user) {
        // Plain ORPCError (no isUserFacing) — the caller catches all errors from this
        // endpoint and shows its own UI ("Invalid friend code"), so the interceptor
        // must stay silent. throwUserFacingError would cause both a toast and the
        // component error state to fire.
        throw new ORPCError("NOT_FOUND", { message: "User not found" });
      }

      let lastScore: number | null = null;
      let gameTitle: string | null = null;
      if (input.gameId) {
        const [results, game] = await Promise.all([
          context.cradle.matchResultsRepository.findByUserId(user.id, input.gameId, 1),
          context.cradle.gameRepository.findById(input.gameId),
        ]);
        if (results.length > 0 && results[0].score != null) {
          lastScore = Number(results[0].score);
        }
        if (game) {
          gameTitle = game.title;
        }
      }

      return { name: user.name, username: user.username, lastScore, gameTitle };
    }),

  sendRequest: protectedRouter
    .input(SEND_FRIEND_REQUEST_SCHEMA)
    .output(FRIEND_REQUEST_RESULT_SCHEMA)
    .handler(async ({ input, context }) => {
      const fromUserId = context.user.id;
      const code = input.code.toUpperCase();

      const targetUser = await context.cradle.userRepository.findByCode(code);
      if (!targetUser) {
        throw new ORPCError("NOT_FOUND", {
          message: "USER_NOT_FOUND",
          data: { error: "USER_NOT_FOUND" },
        });
      }

      if (targetUser.id === fromUserId) {
        throw new ORPCError("BAD_REQUEST", {
          message: "SELF_NOT_ALLOWED",
          data: { error: "SELF_NOT_ALLOWED" },
        });
      }

      const alreadyFriends = await context.cradle.friendshipRepository.areFriends(
        fromUserId,
        targetUser.id,
      );
      if (alreadyFriends) {
        throw new ORPCError("BAD_REQUEST", {
          message: "ALREADY_FRIENDS",
          data: { error: "ALREADY_FRIENDS" },
        });
      }

      const existingOutgoing = await context.cradle.friendRequestRepository.findPendingBetween(
        fromUserId,
        targetUser.id,
      );
      if (existingOutgoing) {
        throw new ORPCError("BAD_REQUEST", {
          message: "REQUEST_ALREADY_PENDING",
          data: { error: "REQUEST_ALREADY_PENDING" },
        });
      }

      const existingIncoming = await context.cradle.friendRequestRepository.findPendingBetween(
        targetUser.id,
        fromUserId,
      );
      if (existingIncoming) {
        // They already sent us a request — accept it automatically.
        await context.cradle.database.transaction().execute(async (trx) => {
          await context.cradle.friendRequestRepository.updateStatus(
            existingIncoming.id,
            "accepted",
            trx,
          );
          await context.cradle.friendshipRepository.createPair(
            existingIncoming.fromUserId,
            existingIncoming.toUserId,
            trx,
          );
        });
        return {
          id: existingIncoming.id,
          status: "accepted",
          createdAt: existingIncoming.createdAt,
        };
      }

      const request = await context.cradle.friendRequestRepository.create(
        fromUserId,
        targetUser.id,
      );
      return {
        id: request.id,
        status: request.status,
        createdAt: request.createdAt,
      };
    }),

  incomingRequests: protectedRouter
    .output(z.array(INCOMING_FRIEND_REQUEST_SCHEMA))
    .handler(async ({ context }) => {
      return await context.cradle.friendRequestRepository.listIncoming(context.user.id);
    }),

  outgoingRequests: protectedRouter
    .output(z.array(OUTGOING_FRIEND_REQUEST_SCHEMA))
    .handler(async ({ context }) => {
      return await context.cradle.friendRequestRepository.listOutgoing(context.user.id);
    }),

  acceptRequest: protectedRouter
    .input(FRIEND_REQUEST_ACTION_SCHEMA)
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      const userId = context.user.id;

      await context.cradle.database.transaction().execute(async (trx) => {
        const request = await context.cradle.friendRequestRepository.findById(input.id, trx);

        if (!request) {
          throw new ORPCError("NOT_FOUND", { message: "Request not found" });
        }
        if (request.toUserId !== userId) {
          throw new ORPCError("FORBIDDEN", { message: "Not your request" });
        }
        if (request.status !== "pending") {
          throwUserFacingError("REQUEST_NOT_PENDING");
        }

        await context.cradle.friendRequestRepository.updateStatus(input.id, "accepted", trx);
        await context.cradle.friendshipRepository.createPair(
          request.fromUserId,
          request.toUserId,
          trx,
        );
      });

      return { success: true };
    }),

  declineRequest: protectedRouter
    .input(FRIEND_REQUEST_ACTION_SCHEMA)
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      const userId = context.user.id;
      const request = await context.cradle.friendRequestRepository.findById(input.id);

      if (!request) {
        throw new ORPCError("NOT_FOUND", { message: "Request not found" });
      }
      if (request.toUserId !== userId) {
        throw new ORPCError("FORBIDDEN", { message: "Not your request" });
      }
      if (request.status !== "pending") {
        throwUserFacingError("REQUEST_NOT_PENDING");
      }

      await context.cradle.friendRequestRepository.updateStatus(input.id, "declined");
      return { success: true };
    }),

  cancelRequest: protectedRouter
    .input(FRIEND_REQUEST_ACTION_SCHEMA)
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      const userId = context.user.id;
      const request = await context.cradle.friendRequestRepository.findById(input.id);

      if (!request) {
        throw new ORPCError("NOT_FOUND", { message: "Request not found" });
      }
      if (request.fromUserId !== userId) {
        throw new ORPCError("FORBIDDEN", { message: "Not your request" });
      }
      if (request.status !== "pending") {
        throwUserFacingError("REQUEST_NOT_PENDING");
      }

      await context.cradle.friendRequestRepository.updateStatus(input.id, "canceled");
      return { success: true };
    }),

  listFriends: protectedRouter.output(FRIEND_LIST_SCHEMA).handler(async ({ context }) => {
    const friends = await context.cradle.friendshipRepository.listFriends(context.user.id);
    return { friends };
  }),

  removeFriend: protectedRouter
    .input(REMOVE_FRIEND_SCHEMA)
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      const userId = context.user.id;

      const areFriends = await context.cradle.friendshipRepository.areFriends(
        userId,
        input.friendUserId,
      );
      if (!areFriends) {
        throw new ORPCError("NOT_FOUND", { message: "Not friends" });
      }

      await context.cradle.friendshipRepository.removePair(userId, input.friendUserId);
      return { success: true };
    }),

  sendGameInvite: protectedRouter
    .input(SEND_GAME_INVITE_SCHEMA)
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      const fromUserId = context.user.id;

      if (input.toUserId === fromUserId) {
        throw new ORPCError("BAD_REQUEST", { message: "Cannot invite yourself" });
      }

      const areFriends = await context.cradle.friendshipRepository.areFriends(
        fromUserId,
        input.toUserId,
      );
      if (!areFriends) {
        throw new ORPCError("FORBIDDEN", { message: "You can only invite friends" });
      }

      await context.cradle.gameInviteRepository.create({
        fromUserId,
        toUserId: input.toUserId,
        gameId: input.gameId,
        lobbyId: input.lobbyId,
        lobbyPassword: input.lobbyPassword,
      });

      return { success: true };
    }),

  gameInvites: protectedRouter.output(z.array(GAME_INVITE_SCHEMA)).handler(async ({ context }) => {
    return await context.cradle.gameInviteRepository.listPendingForUser(context.user.id);
  }),

  dismissGameInvite: protectedRouter
    .input(DISMISS_GAME_INVITE_SCHEMA)
    .output(z.object({ success: z.boolean() }))
    .handler(async ({ input, context }) => {
      await context.cradle.gameInviteRepository.dismiss(input.id, context.user.id);
      return { success: true };
    }),
});
