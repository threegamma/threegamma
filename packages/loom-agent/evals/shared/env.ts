import {
  DEFAULT_LOOM_AGENT_EFFORT,
  DEFAULT_LOOM_AGENT_MODEL_KEY,
  type LoomAgentEffort,
  type LoomAgentModelKey,
} from "@fifth-door/loom";

export interface EvalConfig {
  modelKey: LoomAgentModelKey;
  effort: LoomAgentEffort;
  maxConcurrency: number;
  disableThinking: boolean;
  experimentName?: string;
  update?: boolean;
  agentName?: string;
}

export function loadEvalConfig(): EvalConfig {
  return {
    modelKey: (process.env.EVAL_MODEL as LoomAgentModelKey) ?? DEFAULT_LOOM_AGENT_MODEL_KEY,
    effort: (process.env.EVAL_EFFORT as LoomAgentEffort) ?? DEFAULT_LOOM_AGENT_EFFORT,
    maxConcurrency: process.env.EVAL_CONCURRENCY ? Number(process.env.EVAL_CONCURRENCY) : 5,
    disableThinking: process.env.EVAL_DISABLE_THINKING === "true",
    experimentName: process.env.EVAL_EXPERIMENT_NAME,
    update: process.env.EVAL_UPDATE === "true",
    agentName: process.env.EVAL_AGENT,
  };
}

/**
 * Installs a SIGINT handler that aborts in-flight tasks and force-exits
 * after 3 seconds. Returns the signal to pass into harness options.
 */
export function createAbortHandler(): AbortSignal {
  const controller = new AbortController();
  process.on("SIGINT", () => {
    console.log("\nSIGINT received — aborting in-flight tasks…");
    controller.abort();
    setTimeout(() => process.exit(130), 3000);
  });
  return controller.signal;
}
