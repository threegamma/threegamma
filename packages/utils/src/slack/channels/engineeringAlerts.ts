import { logger } from "@fifth-door/logger";
import { sendSlackMessage } from "../client";

const WEBHOOK_URL = process.env.SLACK_WEBHOOK_ENG_ALERTS_URL;

interface OpsAlertParams {
  title: string;
  message: string;
  service: string;
  context?: Record<string, string | number | boolean | null>;
  severity?: "warning" | "critical";
}

export async function notifyEngineeringAlerts({
  title,
  message,
  service,
  context,
  severity = "warning",
}: OpsAlertParams): Promise<void> {
  try {
    const emoji = severity === "critical" ? "🔴" : "🟡";

    const blocks: Array<Record<string, unknown>> = [
      {
        type: "header",
        text: { type: "plain_text", text: `${emoji} ${title}`, emoji: true },
      },
      {
        type: "section",
        text: { type: "mrkdwn", text: message },
      },
      {
        type: "section",
        fields: [
          { type: "mrkdwn", text: `*Service:*\n${service}` },
          { type: "mrkdwn", text: `*Severity:*\n${severity}` },
        ],
      },
    ];

    if (context && Object.keys(context).length > 0) {
      const contextParts = Object.entries(context)
        .filter(([, v]) => v != null)
        .map(([k, v]) => `${k}: ${v}`);
      blocks.push({
        type: "context",
        elements: [{ type: "mrkdwn", text: contextParts.join(" • ") }],
      });
    }

    blocks.push({
      type: "context",
      elements: [{ type: "mrkdwn", text: `Timestamp: ${new Date().toISOString()}` }],
    });

    await sendSlackMessage(WEBHOOK_URL, {
      text: `${emoji} [${service}] ${title}`,
      blocks,
    });

    logger.info("Ops alert Slack notification sent", { title, service, severity });
  } catch (error) {
    logger.error("Failed to send ops alert Slack notification", {
      error: error instanceof Error ? error.message : String(error),
      title,
      service,
    });
  }
}
