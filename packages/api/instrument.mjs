import { setupLogger } from "@fifth-door/logger";
import * as Sentry from "@sentry/node";
import { nodeProfilingIntegration } from "@sentry/profiling-node";

setupLogger({ service: "API" });

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  enabled: process.env.NODE_ENV === "production",
  environment: process.env.NODE_ENV || "development",
  // Temporarily set to 1.0 for all environments to get more data
  profileSessionSampleRate: process.env.NODE_ENV === "production" ? 1.0 : 1.0,
  profileLifecycle: "trace",
  tracesSampleRate: process.env.NODE_ENV === "production" ? 1.0 : 1.0,
  debug: process.env.NODE_ENV === "development",
  // Don't automatically send PII. We control user data explicitly in middleware
  sendDefaultPii: false,
  // Disable OpenAI integration to prevent conflicts with Braintrust's wrapOpenAI.
  // Sentry's openAIIntegration automatically wraps OpenAI client calls, which interferes
  // with Braintrust's wrapOpenAI wrapper (causes "withResponse is not a function" errors).
  // We use Braintrust for LLM observability, so we don't need Sentry's OpenAI integration.
  integrations: (defaults) => {
    return [
      ...defaults.filter((integration) => integration.name !== "OpenAI"),
      nodeProfilingIntegration(),
    ];
  },
});
