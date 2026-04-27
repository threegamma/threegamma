import { logger } from "@fifth-door/logger";
import { sendSlackMessage } from "../client";

const SPEC_TRUNCATION_LIMIT = 2500;
const CONVERSATION_TRUNCATION_LIMIT = 1000;

const WEBHOOK_URL = process.env.SLACK_WEBHOOK_GAME_SUBMISSIONS_URL;

interface GameSpecGeneratedParams {
  spec: string;
  gameId: number;
  sessionId: number;
  sessionPublicId: string;
  userMessages: string[];
  userName: string;
  userEmail: string;
}

export async function notifyGameSpecGenerated({
  spec,
  gameId,
  sessionId,
  sessionPublicId,
  userMessages,
  userName,
  userEmail,
}: GameSpecGeneratedParams): Promise<void> {
  try {
    const gameNameMatch = spec.match(/^#\s+(.+)$/m);
    const gameName = gameNameMatch ? gameNameMatch[1].trim() : "Unknown Game";

    const truncatedSpec =
      spec.length > SPEC_TRUNCATION_LIMIT ? `${spec.substring(0, SPEC_TRUNCATION_LIMIT)}…` : spec;

    const conversationText = userMessages.map((m) => `> ${m.replace(/\n/g, "\n> ")}`).join("\n\n");
    const truncatedConversation =
      conversationText.length > CONVERSATION_TRUNCATION_LIMIT
        ? `${conversationText.substring(0, CONVERSATION_TRUNCATION_LIMIT)}…`
        : conversationText;

    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const sessionUrl = `${frontendUrl}/sessions/${sessionPublicId}`;

    const blocks: Array<Record<string, unknown>> = [
      {
        type: "header",
        text: { type: "plain_text", text: `🎮 New Game Build — ${gameName}`, emoji: true },
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `Game ID: ${gameId} • Session ID: ${sessionPublicId} • ${userName} (${userEmail})`,
          },
        ],
      },
      { type: "divider" },
      {
        type: "section",
        text: { type: "mrkdwn", text: `*What they asked for:*\n${truncatedConversation}` },
        accessory: {
          type: "button",
          text: { type: "plain_text", text: "Open Session", emoji: true },
          url: sessionUrl,
        },
      },
      { type: "divider" },
      {
        type: "section",
        text: { type: "mrkdwn", text: `*Spec:*\n\`\`\`${truncatedSpec}\`\`\`` },
      },
    ];

    await sendSlackMessage(WEBHOOK_URL, {
      text: `🎮 New Game Build — ${gameName} (Game ID: ${gameId})`,
      blocks,
    });

    logger.info("Game spec Slack notification sent", { gameId, sessionId });
  } catch (error) {
    logger.error("Failed to send game spec Slack notification", {
      error: error instanceof Error ? error.message : String(error),
      gameId,
      sessionId,
    });
  }
}

interface RedditPublishReadyParams {
  gameTitle: string;
  gameSlug: string;
  gameId: number;
  publishedByName: string;
  publishedByEmail: string;
  publishedVersionNumber: number;
  redditVersionNumber: number | null;
}

export async function notifyRedditPublishReady({
  gameTitle,
  gameSlug,
  gameId,
  publishedByName,
  publishedByEmail,
  publishedVersionNumber,
  redditVersionNumber,
}: RedditPublishReadyParams): Promise<void> {
  try {
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";
    const versionText = redditVersionNumber
      ? `Reddit: v${redditVersionNumber} → Published: v${publishedVersionNumber}`
      : `Published: v${publishedVersionNumber} (new to Reddit)`;

    const blocks: Array<Record<string, unknown>> = [
      {
        type: "header",
        text: { type: "plain_text", text: `📣 Ready for Reddit — ${gameTitle}`, emoji: true },
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `Game ID: ${gameId} • ${versionText} • ${publishedByName} (${publishedByEmail})`,
          },
        ],
      },
      { type: "divider" },
      {
        type: "actions",
        elements: [
          {
            type: "button",
            text: { type: "plain_text", text: "Open Game", emoji: true },
            url: `${frontendUrl}/games/${gameSlug}`,
            style: "primary",
          },
        ],
      },
    ];

    await sendSlackMessage(WEBHOOK_URL, {
      text: `📣 Ready for Reddit — ${gameTitle} (${versionText})`,
      blocks,
    });

    logger.info("Reddit publish ready Slack notification sent", { gameId, gameTitle });
  } catch (error) {
    logger.error("Failed to send Reddit publish ready Slack notification", {
      error: error instanceof Error ? error.message : String(error),
      gameId,
      gameTitle,
    });
  }
}

interface GameReportParams {
  reportId: number;
  reason: string;
  reporterUsername: string;
  reporterEmail: string;
  gameId: number | null;
  gameTitle: string | null;
  matchId: number | null;
}

export async function notifyGameReport({
  reportId,
  reason,
  reporterUsername,
  reporterEmail,
  gameId,
  gameTitle,
  matchId,
}: GameReportParams): Promise<void> {
  try {
    const contextParts: string[] = [];
    if (gameTitle) contextParts.push(`Game: ${gameTitle}`);
    if (gameId) contextParts.push(`Game ID: ${gameId}`);
    if (matchId) contextParts.push(`Match: ${matchId}`);
    contextParts.push(`Report ID: ${reportId}`);

    const blocks: Array<Record<string, unknown>> = [
      {
        type: "header",
        text: { type: "plain_text", text: "🚩 Game Report", emoji: true },
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: `*From:* ${reporterUsername} (${reporterEmail})` },
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: `*Reason:* ${reason}` },
      },
      {
        type: "context",
        elements: [{ type: "mrkdwn", text: contextParts.join(" • ") }],
      },
    ];

    await sendSlackMessage(WEBHOOK_URL, {
      text: `🚩 Game Report: ${reason}${gameTitle ? ` (${gameTitle})` : ""}`,
      blocks,
    });

    logger.info("Game report Slack notification sent", { reportId, reporterUsername });
  } catch (error) {
    logger.error("Failed to send game report Slack notification", {
      error: error instanceof Error ? error.message : String(error),
      reportId,
      reporterUsername,
    });
  }
}

interface RulebookSubmissionParams {
  gameTitle: string;
  gameSlug: string;
  rulebook: string;
  userName: string;
  userEmail: string;
  gameId: number;
}

export async function notifyRulebookSubmission({
  gameTitle,
  gameSlug,
  rulebook,
  userName,
  userEmail,
  gameId,
}: RulebookSubmissionParams): Promise<void> {
  try {
    const rulebookPreview = rulebook.length > 500 ? `${rulebook.substring(0, 500)}...` : rulebook;
    const frontendUrl = process.env.FRONTEND_URL || "http://localhost:5173";

    await sendSlackMessage(WEBHOOK_URL, {
      text: `🎮 Game Submission - ${gameTitle}`,
      blocks: [
        {
          type: "header",
          text: {
            type: "plain_text",
            text: `🎮 Game Submission - ${gameTitle}`,
            emoji: true,
          },
        },
        {
          type: "section",
          fields: [
            { type: "mrkdwn", text: `*Submitted By:*\n${userName}` },
            { type: "mrkdwn", text: `*Email:*\n${userEmail}` },
            { type: "mrkdwn", text: `*Game ID:*\n${gameId}` },
          ],
        },
        {
          type: "section",
          text: {
            type: "mrkdwn",
            text: `*Rulebook Preview:*\n\`\`\`${rulebookPreview}\`\`\``,
          },
        },
        { type: "divider" },
        {
          type: "actions",
          elements: [
            {
              type: "button",
              text: { type: "plain_text", text: "Review Rulebook", emoji: true },
              url: `${frontendUrl}/games/edit/${gameSlug}`,
              style: "primary",
            },
          ],
        },
      ],
    });

    logger.info("Slack notification sent successfully", { gameId, gameTitle, userName });
  } catch (error) {
    logger.error("Failed to send Slack notification", {
      error,
      gameId,
      gameTitle,
      userName,
      userEmail,
    });
  }
}
