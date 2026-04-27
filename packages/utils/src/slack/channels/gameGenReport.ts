import { logger } from "@fifth-door/logger";
import { slackifyMarkdown } from "slackify-markdown";
import { sendSlackMessage } from "../client";

const WEBHOOK_URL = process.env.SLACK_WEBHOOK_STUDIO_FEEDBACK_URL;

interface GameGenReportParams {
  report: string;
  totalSessions: number;
  sessionsCompleted: number;
  sessionsWithCompileFailures: number;
  sessionsWithLintFailures: number;
  sessionsWithMarkBuiltFailures: number;
}

export async function notifyGameGenReport({
  report,
  totalSessions,
  sessionsCompleted,
  sessionsWithCompileFailures,
  sessionsWithLintFailures,
  sessionsWithMarkBuiltFailures,
}: GameGenReportParams): Promise<void> {
  try {
    const date = new Date().toLocaleDateString("en-US", {
      timeZone: "America/New_York",
      weekday: "long",
      month: "long",
      day: "numeric",
    });

    const converted = slackifyMarkdown(report);

    const blocks: Array<Record<string, unknown>> = [
      {
        type: "header",
        text: { type: "plain_text", text: `📊 Game Generation Report — ${date}`, emoji: true },
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: converted },
      },
      {
        type: "context",
        elements: [
          {
            type: "mrkdwn",
            text: `Sessions: ${totalSessions} • Completed: ${sessionsCompleted} • Compile failures: ${sessionsWithCompileFailures} • Lint failures: ${sessionsWithLintFailures} • markBuilt failures: ${sessionsWithMarkBuiltFailures}`,
          },
        ],
      },
      {
        type: "context",
        elements: [{ type: "mrkdwn", text: `Generated: ${new Date().toISOString()}` }],
      },
    ];

    await sendSlackMessage(WEBHOOK_URL, {
      text: `📊 Game Generation Report — ${date}`,
      blocks,
    });

    logger.info("Game generation report Slack notification sent", { totalSessions });
  } catch (error) {
    logger.error("Failed to send game generation report Slack notification", {
      error: error instanceof Error ? error.message : String(error),
      totalSessions,
    });
  }
}
