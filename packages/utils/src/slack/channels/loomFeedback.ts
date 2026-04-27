import { logger } from "@fifth-door/logger";
import { sendSlackMessage } from "../client";

const WEBHOOK_URL = process.env.SLACK_WEBHOOK_STUDIO_FEEDBACK_URL;

interface StudioFeedbackParams {
  feedbackId: number;
  feedbackText: string;
  title: string | null;
  description: string | null;
  source: "user" | "agent";
  userName: string;
  userEmail: string;
  sessionId: number | null;
  gameId: number | null;
  gameTitle: string | null;
  matchId: number | null;
  renderer: string | null;
  viewMode: string | null;
}

export async function notifyStudioFeedback({
  feedbackId,
  feedbackText,
  title,
  description,
  source,
  userName,
  userEmail,
  sessionId,
  gameId,
  gameTitle,
  matchId,
  renderer,
  viewMode,
}: StudioFeedbackParams): Promise<void> {
  try {
    const sourceEmoji = source === "agent" ? "🤖" : "👤";
    const headerText = title || "Studio Feedback";

    const contextParts: string[] = [];
    if (renderer) contextParts.push(`Renderer: ${renderer}`);
    if (viewMode) contextParts.push(`View: ${viewMode}`);
    if (gameTitle) contextParts.push(`Game: ${gameTitle}`);
    if (gameId) contextParts.push(`Game ID: ${gameId}`);
    if (matchId) contextParts.push(`Match: ${matchId}`);
    if (sessionId) contextParts.push(`Session: ${sessionId}`);

    const contextText = contextParts.length > 0 ? contextParts.join(" • ") : "No context";

    const blocks: Array<Record<string, unknown>> = [
      {
        type: "header",
        text: { type: "plain_text", text: `${sourceEmoji} ${headerText}`, emoji: true },
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: `*From:* ${userName} (${userEmail})` },
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: `*Feedback:*\n${feedbackText}` },
      },
    ];

    if (description) {
      blocks.push({
        type: "section",
        text: { type: "mrkdwn", text: `*Agent Notes:*\n${description}` },
      });
    }

    blocks.push({
      type: "context",
      elements: [{ type: "mrkdwn", text: contextText }],
    });

    await sendSlackMessage(WEBHOOK_URL, {
      text: `${sourceEmoji} Studio Feedback: ${title || feedbackText.substring(0, 50)}`,
      blocks,
    });

    logger.info("Studio feedback Slack notification sent", { feedbackId, userName });
  } catch (error) {
    logger.error("Failed to send studio feedback Slack notification", {
      error: error instanceof Error ? error.message : String(error),
      feedbackId,
      userName,
    });
  }
}

interface SearchEmptyParams {
  sessionId: number;
  gameId: number | null;
  queries: Array<{ query: string; type?: string }>;
}

export async function notifySearchEmpty({
  sessionId,
  gameId,
  queries,
}: SearchEmptyParams): Promise<void> {
  try {
    const queryList = queries.map((q) => `• ${q.query}${q.type ? ` [${q.type}]` : ""}`).join("\n");

    const contextParts: string[] = [`Session: ${sessionId}`];
    if (gameId) contextParts.push(`Game ID: ${gameId}`);

    const blocks: Array<Record<string, unknown>> = [
      {
        type: "header",
        text: { type: "plain_text", text: "🔍 Index search returned 0 results", emoji: true },
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: `*Queries (${queries.length}):*\n${queryList}` },
      },
      {
        type: "context",
        elements: [{ type: "mrkdwn", text: contextParts.join(" • ") }],
      },
    ];

    await sendSlackMessage(WEBHOOK_URL, {
      text: `🔍 Search empty: ${queries.length} queries returned 0 results (session ${sessionId})`,
      blocks,
    });

    logger.info("Search empty Slack notification sent", { sessionId, queryCount: queries.length });
  } catch (error) {
    logger.error("Failed to send search empty Slack notification", {
      error: error instanceof Error ? error.message : String(error),
      sessionId,
    });
  }
}

interface CapabilityGapParams {
  sessionId: string;
  gameId: number | null;
  gameTitle: string | null;
  userName: string;
  userEmail: string;
  lastUserMessage: string;
  requestSummary: string;
  decision: "declined" | "close_enough";
  gapType: "platform" | "component" | "service" | "other";
  gapDescription: string;
  suggestedAdditions?: string;
  alternativeOffered?: string;
}

export async function notifyCapabilityGap({
  sessionId,
  gameId,
  gameTitle,
  userName,
  userEmail,
  lastUserMessage,
  requestSummary,
  decision,
  gapType,
  gapDescription,
  suggestedAdditions,
  alternativeOffered,
}: CapabilityGapParams): Promise<void> {
  try {
    const decisionEmoji = decision === "declined" ? "🚫" : "🔄";
    const decisionText = decision === "declined" ? "Declined" : "Close Enough";
    const gapTypeLabel = gapType.charAt(0).toUpperCase() + gapType.slice(1);

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const sessionUrl = `${frontendUrl}/sessions/${sessionId}/chat`;

    const contextParts: string[] = [];
    contextParts.push(`<${sessionUrl}|Session: ${sessionId}>`);
    if (gameId) contextParts.push(`Game ID: ${gameId}`);
    if (gameTitle) contextParts.push(`Game: ${gameTitle}`);
    contextParts.push(`User: ${userName} (${userEmail})`);

    const contextText = contextParts.join(" • ");

    const truncatedUserMessage =
      lastUserMessage.length > 300 ? `${lastUserMessage.substring(0, 300)}...` : lastUserMessage;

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
          { type: "mrkdwn", text: `*Gap Type:*\n${gapTypeLabel}` },
          { type: "mrkdwn", text: `*Decision:*\n${decisionText}` },
        ],
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: `*What's Missing:*\n${gapDescription}` },
      },
    ];

    if (suggestedAdditions) {
      blocks.push({
        type: "section",
        text: { type: "mrkdwn", text: `*Suggested SDK Addition:*\n${suggestedAdditions}` },
      });
    }

    if (alternativeOffered) {
      blocks.push({
        type: "section",
        text: { type: "mrkdwn", text: `*Alternative Offered:*\n${alternativeOffered}` },
      });
    }

    blocks.push({
      type: "context",
      elements: [{ type: "mrkdwn", text: contextText }],
    });

    await sendSlackMessage(WEBHOOK_URL, {
      text: `${decisionEmoji} Capability Gap: ${requestSummary}`,
      blocks,
    });

    logger.info("Capability gap Slack notification sent", { sessionId, gapType, decision });
  } catch (error) {
    logger.error("Failed to send capability gap Slack notification", {
      error: error instanceof Error ? error.message : String(error),
      sessionId,
      gapType,
    });
  }
}
