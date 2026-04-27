import { logger } from "@fifth-door/logger";

interface InngestCancellationRequest {
  app_id: string;
  function_id: string;
  started_after?: string;
  started_before?: string;
  if?: string;
}

interface InngestCancellationResponse {
  cancelled_runs: number;
  cancellation_id: string;
}

export async function cancelInngestJob(
  externalId: string,
  functionId: string = "generate-forge-game",
): Promise<boolean> {
  try {
    const signingKey = process.env.INNGEST_SIGNING_KEY;
    if (!signingKey) {
      logger.warn("INNGEST_SIGNING_KEY not found, skipping job cancellation");
      return false;
    }

    // Extract the actual event ID from the externalId (remove "event-" prefix)
    const eventId = externalId.replace(/^event-/, "");

    const cancellationRequest: InngestCancellationRequest = {
      app_id: "fifth-door",
      function_id: functionId,
      if: `event.id == "${eventId}"`,
    };

    // Use local Inngest URL for development, production URL otherwise
    const baseUrl = process.env.INNGEST_BASE_URL || "https://api.inngest.com";
    const response = await fetch(`${baseUrl}/v1/cancellations`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${signingKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(cancellationRequest),
    });

    if (!response.ok) {
      const errorText = await response.text();
      logger.error(`Failed to cancel Inngest job: ${response.status} ${errorText}`);
      return false;
    }

    const result: InngestCancellationResponse = await response.json();
    logger.info(
      `Successfully cancelled ${result.cancelled_runs} Inngest runs with cancellation ID: ${result.cancellation_id}`,
    );

    return result.cancelled_runs > 0;
  } catch (error) {
    logger.error("Error cancelling Inngest job:", error);
    return false;
  }
}
