import { logger } from "@fifth-door/logger";
import type { User } from "@fifth-door/schemas";
import { isLaunchOrAnonymousUser, userNeedsLegalAcceptance } from "@fifth-door/schemas";
import { ORPCError, os } from "@orpc/server";
import type { APIContainer } from "./container";
import { throwUserFacingError } from "./errors";
import { captureErrorToSentry, isClientError } from "./lib/sentry";

// Define context type for dependency injection
export interface Context {
  cradle: APIContainer;
  user?: User;
  requestId: string;
  clientIp: string;
  rpcPath?: string;
}

// Define authenticated context with user
export interface AuthenticatedContext extends Context {
  user: User;
}

// Create base context with Awilix container
export const context = os.$context<Context>();

// Create middleware for error handling (context already provided by server.ts)
export const baseRouter = context.use(async ({ context, next }) => {
  try {
    return await next();
  } catch (error: unknown) {
    if (
      error &&
      typeof error === "object" &&
      "cause" in error &&
      error.cause &&
      typeof error.cause === "object" &&
      "issues" in error.cause
    ) {
      const errorWithCause = error as { cause: { issues: unknown } };
      logger.error("Validation Issues", { errors: errorWithCause.cause.issues });
    } else if (!isClientError(error)) {
      if (error instanceof Error) {
        logger.error(`oRPC Handler Error: ${error.message}\n${error.stack}`);
      } else {
        logger.error(`oRPC Handler Error: ${error}`);
      }
    }

    captureErrorToSentry(error, {
      handler: "oRPC",
      requestId: context.requestId,
    });

    throw error;
  }
});

// Protected router with authentication
export const protectedRouter = baseRouter.use(async ({ context, next }) => {
  // User is injected from Hono context by server.ts
  if (!context.user) {
    throw new ORPCError("UNAUTHORIZED");
  }

  const routePath = context.rpcPath;
  const bypassLegalAcceptance =
    routePath === "/rpc/user/acceptLegalDocuments" || routePath === "/rpc/user/getProfile";

  if (!bypassLegalAcceptance && !isLaunchOrAnonymousUser(context.user)) {
    const legalDocuments = await context.cradle.userRepository.getCurrentLegalDocuments();
    if (userNeedsLegalAcceptance(context.user, legalDocuments)) {
      throwUserFacingError("LEGAL_ACCEPTANCE_REQUIRED");
    }
  }

  return next({
    context: {
      user: context.user as User, // Type assertion since we've checked it exists
    },
  });
});
