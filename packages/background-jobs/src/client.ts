import { runWithLogContext } from "@fifth-door/logger";
import { sentryMiddleware } from "@inngest/middleware-sentry";
import { dependencyInjectionMiddleware, Inngest } from "inngest";
import { container } from "./container";

type HandlerContext = {
  runId: string;
  step: {
    run: (name: string, fn: () => Promise<unknown>) => Promise<unknown>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
};
type Handler = (ctx: HandlerContext) => Promise<unknown>;

// Create a client to send and receive events
const baseInngest = new Inngest({
  id: "fifth-door",
  name: "Fifth Door Game Generation",
  middleware: [sentryMiddleware(), dependencyInjectionMiddleware({ container })],
});

const originalCreateFunction = baseInngest.createFunction.bind(baseInngest);

// Override createFunction to add logging context
baseInngest.createFunction = ((config: unknown, trigger: unknown, handler: Handler) => {
  // Wrap the handler with logging context
  const wrappedHandler = async (ctx: HandlerContext) => {
    // Wrap step.run to maintain logging context
    const originalStepRun = ctx.step.run.bind(ctx.step);
    ctx.step.run = async (name: string, fn: () => Promise<unknown>) => {
      return originalStepRun(name, async () => {
        return runWithLogContext(ctx.runId, fn);
      });
    };

    return runWithLogContext(ctx.runId, async () => {
      return await handler(ctx);
    });
  };

  return originalCreateFunction(
    config as Parameters<typeof originalCreateFunction>[0],
    trigger as Parameters<typeof originalCreateFunction>[1],
    wrappedHandler as Parameters<typeof originalCreateFunction>[2],
  );
}) as typeof baseInngest.createFunction;

export const inngest = baseInngest;
