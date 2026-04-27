import type { CapabilityGapReport } from "@fifth-door/agent-tools";
import type { GameRepository, UserRepository } from "@fifth-door/db/repositories";
import { logger } from "@fifth-door/logger";

/**
 * Reports capability gaps detected by the agent to the team via Slack.
 *
 * When the agent can't fulfill a user request due to missing SDK features,
 * it files a structured report so the team can track and prioritize additions.
 */
export class CapabilityGapService {
  constructor(
    private gameRepository: GameRepository,
    private userRepository: UserRepository,
  ) {}

  createReporter(
    sessionPublicId: string,
    gameId: number | null,
    userId: string,
  ): (report: CapabilityGapReport) => Promise<void> {
    return async (report: CapabilityGapReport) => {
      const user = await this.userRepository.findById(userId);
      const userName = user?.username ?? user?.name ?? userId;
      const userEmail = user?.email ?? "";
      await this.sendToSlack({ sessionPublicId, gameId, userName, userEmail, ...report });
    };
  }

  private async sendToSlack(params: {
    sessionPublicId: string;
    gameId: number | null;
    userName: string;
    userEmail: string;
    lastUserMessage: string;
    requestSummary: string;
    decision: "declined" | "close_enough";
    gapType: "platform" | "component" | "service" | "other";
    gapDescription: string;
    suggestedAdditions?: string;
    alternativeOffered?: string;
  }): Promise<void> {
    const webhookUrl = process.env.SLACK_WEBHOOK_STUDIO_FEEDBACK_URL;
    if (!webhookUrl) {
      logger.info("Slack webhook not configured, skipping capability gap notification", {
        sessionPublicId: params.sessionPublicId,
        gapType: params.gapType,
      });
      return;
    }

    try {
      let gameTitle: string | null = null;
      if (params.gameId) {
        const game = await this.gameRepository.findById(params.gameId);
        gameTitle = game?.title ?? null;
      }

      const decisionEmoji = params.decision === "declined" ? "🚫" : "🔄";
      const decisionText = params.decision === "declined" ? "Declined" : "Close Enough";
      const gapTypeLabel = params.gapType.charAt(0).toUpperCase() + params.gapType.slice(1);

      const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
      const sessionUrl = `${frontendUrl}/sessions/${params.sessionPublicId}/chat`;

      const contextParts: string[] = [];
      contextParts.push(`<${sessionUrl}|Session: ${params.sessionPublicId}>`);
      if (params.gameId) contextParts.push(`Game ID: ${params.gameId}`);
      if (gameTitle) contextParts.push(`Game: ${gameTitle}`);
      contextParts.push(`User: ${params.userName} (${params.userEmail})`);

      const contextText = contextParts.join(" • ");

      const truncatedUserMessage =
        params.lastUserMessage.length > 300
          ? `${params.lastUserMessage.substring(0, 300)}...`
          : params.lastUserMessage;

      const blocks: Array<Record<string, unknown>> = [
        {
          type: "header",
          text: {
            type: "plain_text",
            text: `${decisionEmoji} Capability Gap - ${decisionText}`,
            emoji: true,
          },
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*User Request:*\n>${truncatedUserMessage.replace(/\n/g, "\n>")}`,
          },
        },
        {
          type: "section",
          fields: [
            {
              type: "mrkdwn",
              text: `*Gap Type:*\n${gapTypeLabel}`,
            },
            {
              type: "mrkdwn",
              text: `*Decision:*\n${decisionText}`,
            },
          ],
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*What's Missing:*\n${params.gapDescription}`,
          },
        },
      ];

      if (params.suggestedAdditions) {
        blocks.push({
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*Suggested SDK Addition:*\n${params.suggestedAdditions}`,
          },
        });
      }

      if (params.alternativeOffered) {
        blocks.push({
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*Alternative Offered:*\n${params.alternativeOffered}`,
          },
        });
      }

      blocks.push({
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: contextText,
          },
        ],
      });

      const message = {
        text: `${decisionEmoji} Capability Gap: ${params.requestSummary}`,
        blocks,
      };

      const response = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(message),
      });

      if (!response.ok) {
        throw new Error(`Slack API returned ${response.status}: ${await response.text()}`);
      }

      logger.info("Capability gap Slack notification sent", {
        sessionPublicId: params.sessionPublicId,
        gapType: params.gapType,
        decision: params.decision,
      });
    } catch (error) {
      logger.error("Failed to send capability gap Slack notification", {
        error: error instanceof Error ? error.message : String(error),
        sessionPublicId: params.sessionPublicId,
        gapType: params.gapType,
      });
    }
  }
}
