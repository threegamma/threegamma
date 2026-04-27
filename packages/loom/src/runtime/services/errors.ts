/**
 * Base class for Loom service errors.
 *
 * These errors are thrown by services and caught by the orchestrator
 * to produce enhanced error responses for the client.
 *
 * Runtime-only - not exposed to game code or the agent.
 */

export type ServiceErrorType = "content_not_found" | "llm_failed" | "service_unavailable";

/**
 * Serialized service error for API/client responses.
 * This is what gets sent over the wire when a service error occurs.
 */
export interface ServiceError {
  type: ServiceErrorType;
  message: string;
  details?: Record<string, unknown>;
}

export abstract class LoomServiceError extends Error {
  abstract readonly errorType: ServiceErrorType;

  constructor(message: string) {
    super(message);
    this.name = this.constructor.name;
  }

  abstract getDetails(): Record<string, unknown>;
}

export function isLoomServiceError(error: unknown): error is LoomServiceError {
  return error instanceof LoomServiceError;
}

/**
 * Serialized service error shape for IPC communication.
 * When errors pass through worker IPC, they lose their class identity
 * and become plain objects with these properties attached.
 */
export interface SerializedServiceError {
  message: string;
  errorType: ServiceErrorType | "unknown";
  details?: Record<string, unknown>;
}

/**
 * Type guard for errors that have been serialized through IPC.
 * Use this when checking errors that may have come from worker communication.
 */
export function hasServiceErrorType(error: unknown): error is Error & SerializedServiceError {
  return (
    error instanceof Error &&
    "errorType" in error &&
    typeof (error as { errorType: unknown }).errorType === "string"
  );
}

/**
 * Format a service error for user display.
 */
export function formatServiceError(error: ServiceError): string {
  switch (error.type) {
    case "content_not_found":
      return `Game content not available: ${error.message}`;
    case "llm_failed":
      return `AI service temporarily unavailable: ${error.message}`;
    case "service_unavailable":
      return `Service unavailable: ${error.message}`;
    default:
      return error.message;
  }
}

/**
 * Thrown when a service is unavailable or misconfigured.
 * Used by noop service implementations.
 */
export class ServiceUnavailableError extends LoomServiceError {
  readonly errorType = "service_unavailable" as const;

  constructor(
    readonly service: string,
    readonly reason: string,
  ) {
    super(`Service "${service}" unavailable: ${reason}`);
  }

  getDetails(): Record<string, unknown> {
    return {
      service: this.service,
      reason: this.reason,
    };
  }
}
