import { APICallError } from "ai";

const STREAM_ERROR_MAX_LENGTH = 320;
const MAX_STREAM_ERRORS_TO_SURFACE = 3;

// https://ai-sdk.dev/docs/ai-sdk-core/error-handling
// https://ai-sdk.dev/docs/reference/ai-sdk-errors

export function summarizeStreamError(error: unknown): string {
  const details: string[] = [];

  if (error instanceof Error) {
    details.push(`${error.name}: ${truncate(error.message, STREAM_ERROR_MAX_LENGTH)}`);

    if (APICallError.isInstance(error)) {
      if (error.statusCode != null) details.push(`status=${error.statusCode}`);
      if (error.isRetryable) details.push("retryable=true");
      if (error.responseBody)
        details.push(`body=${truncate(error.responseBody, STREAM_ERROR_MAX_LENGTH)}`);
    }

    if (error.cause) {
      details.push(`cause=${summarizeStreamError(error.cause)}`);
    }
  } else {
    try {
      details.push(truncate(JSON.stringify(error), STREAM_ERROR_MAX_LENGTH));
    } catch {
      details.push(String(error));
    }
  }

  return details.join(" | ");
}

export function appendStreamErrorsToNoOutputError(error: unknown, streamErrors: string[]): unknown {
  if (!isNoOutputGeneratedError(error) || streamErrors.length === 0) {
    return error;
  }

  const streamSummary = streamErrors.slice(0, MAX_STREAM_ERRORS_TO_SURFACE).join(" || ");

  if (error instanceof Error) {
    if (error.message.includes("Stream errors:")) {
      return error;
    }

    const enriched = new Error(`${error.message} Stream errors: ${streamSummary}`, {
      cause: error,
    });
    enriched.name = error.name;
    return enriched;
  }

  return new Error(`No output generated. Stream errors: ${streamSummary}`);
}

export function isNoOutputGeneratedError(error: unknown): boolean {
  if (!(error instanceof Error)) {
    return false;
  }
  return (
    error.name === "AI_NoOutputGeneratedError" || error.message.includes("No output generated")
  );
}

function truncate(value: string, maxLength: number): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  return normalized.length <= maxLength ? normalized : `${normalized.slice(0, maxLength)}...`;
}
