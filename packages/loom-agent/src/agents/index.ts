import type { LoomAgent } from "../agent";
import { AiAgent } from "./default/ai";
import { OrchestratedAgent } from "./orchestrated/agent";

export function createAgent(name: string, config?: Record<string, unknown>): LoomAgent {
  switch (name) {
    case "ai":
      return new AiAgent(config ?? {});
    case "orchestrated":
      return new OrchestratedAgent(config ?? {});
    default:
      throw new Error(`Unknown agent: "${name}". Available: ai, orchestrated`);
  }
}

export type { AiAgentConfig } from "./default/ai";
export { AiAgent } from "./default/ai";
export type { OrchestratedAgentConfig } from "./orchestrated/agent";
export { OrchestratedAgent } from "./orchestrated/agent";
