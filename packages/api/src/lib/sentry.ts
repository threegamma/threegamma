import { ORPCError } from "@orpc/server";
import * as Sentry from "@sentry/node";

interface HonoContext {
  get: (key: string) => string | undefined;
  req: {
    method: string;
    path: string;
    url: string;
  };
}

/**
 * Returns true for client errors (4xx) that should not be reported to Sentry.
 * Uses ORPCError.status as the signal — 4xx are expected client errors, 5xx are bugs.
 */
export function isClientError(error: unknown): boolean {
  return error instanceof ORPCError && error.status < 500;
}

/**
 * Captures an error to Sentry with request context.
 * Works for both Hono routes (with Hono context) and oRPC handlers (without context).
 */
export function captureErrorToSentry(
  error: unknown,
  options?: {
    honoContext?: HonoContext;
    requestId?: string;
    handler?: string;
  },
): void {
  // Skip Zod validation errors
  if (
    error &&
    typeof error === "object" &&
    "cause" in error &&
    error.cause &&
    typeof error.cause === "object" &&
    "issues" in error.cause
  ) {
    return;
  }

  // Skip client errors (4xx) — these are expected user/client mistakes, not server bugs
  if (isClientError(error)) {
    return;
  }

  let requestId: string | undefined;
  let method: string | undefined;
  let path: string | undefined;
  let url: string | undefined;

  if (options?.honoContext) {
    requestId = options.honoContext.get("requestId");
    method = options.honoContext.req.method;
    path = options.honoContext.req.path;
    url = options.honoContext.req.url;
  }

  if (options?.requestId) {
    requestId = options.requestId;
  }

  Sentry.captureException(error, {
    tags: {
      requestId,
      method,
      path,
      ...(options?.handler && { handler: options.handler }),
    },
    extra: {
      requestId,
      method,
      path,
      url,
    },
  });
}
