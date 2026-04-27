interface SlackMessage {
  text: string;
  blocks?: Array<Record<string, unknown>>;
}

export type { SlackMessage };

const isProduction = () => process.env.NODE_ENV === "production";

export async function sendSlackMessage(
  webhookUrl: string | undefined,
  message: SlackMessage,
): Promise<void> {
  if (!isProduction()) return;
  if (!webhookUrl) return;

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(message),
  });

  if (!response.ok) {
    throw new Error(`Slack API returned ${response.status}: ${await response.text()}`);
  }
}
