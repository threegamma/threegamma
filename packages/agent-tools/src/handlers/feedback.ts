import { logger } from "@fifth-door/logger";
import type { ReportCapabilityGapInput } from "../schemas/feedback";
import type { ToolContext, ToolResult } from "../types";

export async function reportCapabilityGap(
  input: ReportCapabilityGapInput,
  ctx: ToolContext,
): Promise<ToolResult> {
  const lastUserMessage =
    ctx.messages.filter((m) => m.role === "user").pop()?.content || "No user message found";

  logger.info("Reporting capability gap", {
    sessionId: ctx.conversationId,
    gameId: ctx.gameId,
    decision: input.decision,
    gapType: input.gapType,
  });

  try {
    if (!ctx.reportCapabilityGap) {
      return {
        success: false,
        message: "Capability gap reporting not available in this context.",
      };
    }

    await ctx.reportCapabilityGap({
      lastUserMessage,
      requestSummary: input.requestSummary,
      decision: input.decision,
      gapType: input.gapType,
      gapDescription: input.gapDescription,
      suggestedAdditions: input.suggestedAdditions,
      alternativeOffered: input.alternativeOffered,
    });

    return {
      success: true,
      message: "Capability gap reported to team",
    };
  } catch (error) {
    logger.error("Failed to report capability gap", {
      error,
      sessionId: ctx.conversationId,
    });
    return {
      success: false,
      message: `Failed to report capability gap: ${error instanceof Error ? error.message : "Unknown error"}`,
    };
  }
}
