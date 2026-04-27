import type { router } from "@fifth-door/api/routers/index";
import { createORPCClient, onError } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { RouterClient } from "@orpc/server";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { showAPIError } from "@/components/ui/api-error";
import { signOut } from "@/lib/auth";
import { getApiUrl } from "@/lib/env";
import { CLIENT_ERROR_MESSAGES } from "@/lib/errors";

export { CLIENT_ERROR_MESSAGES } from "@/lib/errors";

// Store the last request ID from any API call
let lastRequestId: string | null = null;

// Extended Error type that includes request ID
export interface APIError extends Error {
  requestId?: string;
}

export function getLastRequestId(): string | null {
  return lastRequestId;
}

// Extract request ID from error object
export function getRequestIdFromError(error: unknown): string | null {
  // If error is explicitly null, don't show request ID (used for user-facing errors)
  if (error === null) {
    return null;
  }
  if (error && typeof error === "object" && "requestId" in error) {
    return (error as APIError).requestId || null;
  }
  // Fallback to last known request ID
  return lastRequestId;
}

// Extract a machine error code from an unknown error object.
export function getErrorCode(error: unknown): string | undefined {
  const code = (error as { data?: { error?: unknown } }).data?.error;
  return typeof code === "string" ? code : undefined;
}

const link = new RPCLink({
  url: `${getApiUrl()}/rpc`,
  headers: async () => {
    // Better Auth uses cookies by default, not tokens in headers
    // Let cookies be sent automatically with credentials: true
    return {};
  },
  fetch: async (request, init) => {
    const response = await globalThis.fetch(request, { ...init, credentials: "include" });

    // Capture request ID from response headers
    const requestId = response.headers.get("X-Request-ID");
    if (requestId) {
      lastRequestId = requestId;
    }

    return response;
  },
  interceptors: [
    onError(async (error) => {
      // Don't log or show AbortErrors - they're expected when requests are cancelled
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }

      // Also check if the error was caused by an AbortError (e.g., parsing errors during abort)
      if (
        error instanceof Error &&
        error.cause instanceof Error &&
        error.cause.name === "AbortError"
      ) {
        return;
      }

      const errorObj = error as Record<string, unknown>;
      const statusCode = errorObj.status || errorObj.statusCode;
      const errorMessage = error instanceof Error ? error.message : String(error);

      const isUserFacing =
        errorObj.data &&
        typeof errorObj.data === "object" &&
        (errorObj.data as Record<string, unknown>).isUserFacing === true;

      // Handle 401 Unauthorized - sign out and redirect to login
      if (
        statusCode === 401 ||
        statusCode === "401" ||
        errorMessage.toLowerCase().includes("unauthorized")
      ) {
        await signOut();
        const currentPath = window.location.pathname + window.location.search;
        // Only preserve redirect if they were on a page other than / or /sign-in
        if (currentPath !== "/" && currentPath !== "/sign-in") {
          window.location.href = `/sign-in?redirect=${encodeURIComponent(currentPath)}`;
        } else {
          window.location.href = "/sign-in";
        }
        return;
      }

      // Redirect to legal acceptance page (same pattern as 401 redirect)
      if (isUserFacing && errorMessage === "LEGAL_ACCEPTANCE_REQUIRED") {
        if (window.location.pathname !== "/accept-legal") {
          const currentPath = window.location.pathname + window.location.search;
          window.location.href = `/accept-legal?redirect=${encodeURIComponent(currentPath)}`;
        }
        return;
      }

      // Skip non-user-facing 4xx — the caller handles display for these
      if (!isUserFacing && Number(statusCode) >= 400 && Number(statusCode) < 500) {
        return;
      }

      // Attach request ID to error object
      const requestId = lastRequestId;
      if (requestId && error instanceof Error) {
        (error as APIError).requestId = requestId;
      }

      // Log error with request ID if available
      if (requestId) {
        console.error(`oRPC Error [${requestId}]:`, error);
      } else {
        console.error("oRPC Error:", error);
      }

      // Resolve the display message: look up isUserFacing key in the table, fall back to message
      const displayMessage = isUserFacing
        ? (CLIENT_ERROR_MESSAGES[errorMessage] ?? errorMessage)
        : "Something went wrong";

      showAPIError({
        title: "Something went wrong",
        message: displayMessage,
      });
    }),
  ],
});

export const orpcClient: RouterClient<typeof router> = createORPCClient(link);

export const orpc = createTanstackQueryUtils(orpcClient);
