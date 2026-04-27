import { logger } from "@fifth-door/logger";
import { SUBMIT_RULEBOOK_RESPONSE_SCHEMA, SUBMIT_RULEBOOK_SCHEMA } from "@fifth-door/schemas";
import { slack } from "@fifth-door/utils";
import { protectedRouter } from "../context";

export const gameRequestsRouter = protectedRouter.router({
  submitRulebook: protectedRouter
    .input(SUBMIT_RULEBOOK_SCHEMA)
    .output(SUBMIT_RULEBOOK_RESPONSE_SCHEMA)
    .handler(async ({ input, context }) => {
      const { gameId } = input;

      // Get the game to validate ownership and status
      const game = await context.cradle.gameRepository.findById(gameId);

      if (!game) {
        throw new Error("Game not found");
      }

      // Verify user owns the game
      if (game.ownerUserId !== context.user.id) {
        throw new Error("You can only submit your own games");
      }

      // Check game status is appropriate for submission (must be unbuilt)
      if (game.status !== "unbuilt") {
        throw new Error(`Game cannot be submitted in status: ${game.status}`);
      }

      // Get the conversation to access the rulebook content
      const conversation = await context.cradle.conversationRepository.findByGameId(gameId);

      if (!conversation || !conversation.content) {
        throw new Error("No rulebook found for this game");
      }

      // Update the game's rulebook field with the conversation's content
      await context.cradle.gameRepository.updateRulebook(gameId, conversation.content);

      // Send Slack notification
      await slack.notifyRulebookSubmission({
        gameTitle: game.title,
        gameSlug: game.slug,
        rulebook: conversation.content,
        userName: context.user.name || "Unknown",
        userEmail: context.user.email,
        gameId: game.id,
      });

      logger.info("Rulebook submitted for review", {
        gameId,
        gameTitle: game.title,
        userId: context.user.id,
        userName: context.user.name,
        userEmail: context.user.email,
      });

      return {
        success: true,
        message: `Rulebook for "${game.title}" submitted for review!`,
      };
    }),
});
