import { setupLogger } from "@fifth-door/logger";
import * as Sentry from "@sentry/node";
import { nodeProfilingIntegration } from "@sentry/profiling-node";

setupLogger({ service: "JOBS" });

// Errors that propagate as unhandled rejections from the AI SDK's abort mechanism
// but are properly caught and recovered from by the agent infrastructure.
const RECOVERABLE_ERROR_TYPES = new Set(["StaleDependenciesError"]);

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: process.env.NODE_ENV === "production",
  environment: process.env.NODE_ENV || "development",
  profileSessionSampleRate: process.env.NODE_ENV === "production" ? 1.0 : 1.0,
  profileLifecycle: "trace",
  tracesSampleRate: process.env.NODE_ENV === "production" ? 1.0 : 1.0,
  debug: process.env.NODE_ENV === "development",
  sendDefaultPii: false,
  // Disable OpenAI integration to prevent conflicts with Braintrust's wrapOpenAI.
  integrations: (defaults) => {
    return [
      ...defaults.filter((integration) => integration.name !== "OpenAI"),
      nodeProfilingIntegration(),
    ];
  },
  beforeSend(event) {
    const isRecoverable = event.exception?.values?.some(
      (v) => v.type && RECOVERABLE_ERROR_TYPES.has(v.type),
    );
    return isRecoverable ? null : event;
  },
});
