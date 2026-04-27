import type { Game } from "@fifth-door/schemas";
import { ORPCError, os } from "@orpc/server";
import type { AuthenticatedContext } from "../context";

/** Middleware that requires the current user to be an admin. */
export const requireAdmin = os
  .$context<AuthenticatedContext>()
  .middleware(async ({ context, next }) => {
    if (context.user.admin !== true) {
      throw new ORPCError("FORBIDDEN", { message: "Admin access required" });
    }
    return next({ context });
  });

interface GetAuthorizedLoomSessionParams {
  cradle: AuthenticatedContext["cradle"];
  sessionId: string;
  user: Pick<AuthenticatedContext["user"], "id" | "admin">;
}

export async function getAuthorizedLoomSession({
  cradle,
  sessionId,
  user,
}: GetAuthorizedLoomSessionParams) {
  let conversation = await cradle.conversationRepository.findByPublicId(sessionId);

  if (!conversation && /^\d+$/.test(sessionId)) {
    conversation = await cradle.conversationRepository.findById(Number(sessionId));
  }

  if (!conversation) {
    throw new ORPCError("NOT_FOUND", { message: `Session ${sessionId} not found` });
  }

  const metadata = conversation.metadata as { userId?: string } | null;
  const isOwner = metadata?.userId === user.id;
  const isAdmin = user.admin === true;

  if (!isOwner && !isAdmin) {
    throw new ORPCError("FORBIDDEN", { message: "You do not have access to this session" });
  }

  return conversation;
}

/**
 * Middleware that verifies the current user is either the creator of a loom session or an admin.
 * Session ownership is tracked via conversations.metadata->>'userId'.
 */
export const canAccessLoomSession = os
  .$context<AuthenticatedContext>()
  .middleware(async ({ context, next }, sessionId: string) => {
    const conversation = await getAuthorizedLoomSession({
      cradle: context.cradle,
      sessionId,
      user: context.user,
    });

    return next({ context: { conversation } });
  });

export const ownsGame = os
  .$context<AuthenticatedContext>()
  .middleware(async ({ context, next }, gameId: number) => {
    const game = await context.cradle.gameRepository.findById(gameId);

    if (!game) {
      throw new ORPCError("NOT_FOUND", { message: `Game ${gameId} not found` });
    }

    if (game.ownerUserId !== context.user.id) {
      throw new ORPCError("FORBIDDEN", { message: "Unauthorized to modify this game" });
    }

    return next({ context: { game } });
  });

export interface GameContext {
  game: Game;
}
