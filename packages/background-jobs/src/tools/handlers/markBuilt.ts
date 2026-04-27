import { parseToolResultData } from "@fifth-door/agent-tools";
import { sendGameReadyEmail } from "@fifth-door/email";
import { logger } from "@fifth-door/logger";
import type { MarkBuiltContext, MarkBuiltEventData } from "./types";

export async function handleMarkBuilt(
  data: MarkBuiltEventData,
  ctx: MarkBuiltContext,
): Promise<void> {
  const { messageId, streamMessageId } = data;

  try {
    const { gameId } = ctx.session;
    if (!gameId) {
      throw new Error("markBuilt called without gameId");
    }

    logger.info("handleMarkBuilt started", { gameId, sessionId: ctx.sessionId });

    await ctx.advanceBuildStage("ready");

    const isFirstBuild = !(await ctx.gameRepository.hasCompletedBuild(gameId));

    await ctx.saveGameFilesOnReady(gameId);
    await ctx.gameRepository.transitionToBuilt(gameId);
    const game = await ctx.gameRepository.findById(gameId);
    if (!game) {
      throw new Error(`Game not found: ${gameId}`);
    }
    const { slug: gameSlug, title: gameTitle, ownerUserId } = game;

    await ctx.matchEventBroadcaster.publish(ctx.channel, {
      type: "build_status",
      data: { status: "built" },
    });

    await ctx.matchEventBroadcaster.publish(ctx.channel, {
      type: "game_ready",
      data: { gameId, gameSlug, gameTitle },
    });

    const markBuiltData = parseToolResultData("markBuilt", data.result);
    const { userSummary, versionLabel } = markBuiltData ?? {};

    const activeVersion = await ctx.gameVersionRepository.findLatestActiveByGameId(gameId);
    if (activeVersion) {
      await ctx.gameVersionRepository.updateVersion(activeVersion.id, {
        ...(versionLabel ? { summary: versionLabel } : {}),
        versionStatus: "built",
      });
    }

    if (ctx.buildProgressMessageId) {
      const progressMsg = await ctx.loomMessageRepository.findById(ctx.buildProgressMessageId);
      const existingMeta = (progressMsg?.metadata as Record<string, unknown>) || {};
      const existingProgress = existingMeta.buildProgress as Record<string, unknown> | undefined;
      await ctx.loomMessageRepository.updateMetadata(ctx.buildProgressMessageId, {
        ...existingMeta,
        buildProgress: { ...existingProgress, completed: true },
      });
    }

    if (userSummary) {
      await ctx.loomMessageRepository.create({
        sessionId: ctx.sessionId,
        role: "assistant",
        content: userSummary,
      });
      await ctx.matchEventBroadcaster.publish(ctx.channel, {
        type: "build_complete",
        data: { userSummary, gameSlug, gameTitle },
      });
    }

    if (isFirstBuild) {
      try {
        const owner = await ctx.userRepository.findById(ownerUserId);
        await sendGameReadyEmail(owner ?? null, gameTitle, ctx.publicSessionId);
      } catch (emailError) {
        logger.error("Failed to send game ready email", {
          gameId,
          ownerUserId,
          error: emailError instanceof Error ? emailError.message : String(emailError),
        });
      }
    }

    logger.info("Game marked built", {
      gameId,
      sessionId: ctx.sessionId,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : `Unknown markBuilt failure: ${String(error)}`;
    const failedResult = {
      success: false,
      message: `markBuilt failed during finalization: ${message}`,
    };

    logger.error("markBuilt finalization failed", {
      sessionId: ctx.sessionId,
      gameId: ctx.session.gameId,
      error: message,
    });

    await ctx.loomMessageRepository.updateToolOutput(messageId, failedResult);

    await ctx.matchEventBroadcaster.publish(ctx.channel, {
      type: "tool_result",
      data: {
        name: "markBuilt",
        result: failedResult,
        success: false,
        streamMessageId,
        messageId,
      },
    });

    throw new Error(failedResult.message);
  }
}
