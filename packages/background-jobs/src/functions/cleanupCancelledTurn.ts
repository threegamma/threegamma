import { logger } from "@fifth-door/logger";
import { inngest } from "../client";
import type { LoomAgentV2TurnEventData } from "./executeLoomInferenceTurn";

function agentChannel(sessionId: string): string {
  return `agent:session:${sessionId}`;
}

/**
 * Handles cleanup when an agent turn is cancelled by Inngest (finish timeout, cancelOn, or API).
 */
export const cleanupCancelledTurn = inngest.createFunction(
  {
    id: "cleanup-cancelled-loom-turn",
    name: "Cleanup Cancelled Loom Turn",
    retries: 0,
  },
  {
    event: "inngest/function.cancelled",
    if: "event.data.function_id == 'fifth-door-execute-loom-agent-v2-turn'",
  },
  async ({ event, container }) => {
    const originalEventData = event.data.event.data as LoomAgentV2TurnEventData;
    const { sessionId, userMessageId } = originalEventData;

    const { conversationRepository, matchEventBroadcaster } = container.cradle;

    const conversation = await conversationRepository.findById(sessionId);
    if (!conversation) {
      logger.warn("Cancelled turn cleanup: session not found", { sessionId });
      return;
    }

    const metadata = (conversation.metadata as Record<string, unknown>) || {};

    if (metadata.agentStatus === "idle") {
      logger.info("Cancelled turn cleanup: session already idle (likely user stop)", {
        sessionId,
      });
      return;
    }

    const channel = agentChannel(conversation.publicId);

    await conversationRepository.updateMetadata(sessionId, {
      ...metadata,
      terminationReason: "timeout",
      terminatedAt: new Date().toISOString(),
    });

    await conversationRepository.setLastError(sessionId, {
      message: "Something went wrong. Please try again.",
      lastUserMessageId: userMessageId,
      recoverable: true,
    });

    await conversationRepository.setAgentStatus(sessionId, "idle");

    await matchEventBroadcaster.publish(channel, {
      type: "error",
      data: { message: "Something went wrong. Please try again." },
    });
    await matchEventBroadcaster.publish(channel, { type: "done" });

    logger.info("Cancelled turn cleanup complete", {
      sessionId,
      terminationReason: "timeout",
    });
  },
);
