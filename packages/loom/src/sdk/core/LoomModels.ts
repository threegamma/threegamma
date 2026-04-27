/** Model keys available for Loom agent code generation */
export const LOOM_AGENT_MODEL_KEYS = [
  "CLAUDE_4_6_OPUS",
  "CLAUDE_4_5_OPUS",
  "CLAUDE_4_6_SONNET",
  "CLAUDE_4_5_SONNET",
  "GPT_5_2",
  "GPT_5_4",
] as const;

export type LoomAgentModelKey = (typeof LOOM_AGENT_MODEL_KEYS)[number];

export const DEFAULT_LOOM_AGENT_MODEL_KEY: LoomAgentModelKey = "CLAUDE_4_5_OPUS";

/** Display labels for UI */
export const LOOM_AGENT_MODEL_LABELS: Record<LoomAgentModelKey, string> = {
  CLAUDE_4_6_OPUS: "Claude 4.6 Opus",
  CLAUDE_4_5_OPUS: "Claude 4.5 Opus",
  CLAUDE_4_6_SONNET: "Claude 4.6 Sonnet",
  CLAUDE_4_5_SONNET: "Claude 4.5 Sonnet",
  GPT_5_2: "GPT 5.2",
  GPT_5_4: "GPT 5.4",
};

/** Thinking effort levels for agent sessions */
export const LOOM_AGENT_EFFORT_LEVELS = ["low", "medium", "high", "non-adaptive"] as const;

export type LoomAgentEffort = (typeof LOOM_AGENT_EFFORT_LEVELS)[number];

export const DEFAULT_LOOM_AGENT_EFFORT: LoomAgentEffort = "high";

/** Models that support adaptive thinking (and the effort selector) */
export const ADAPTIVE_THINKING_MODEL_KEYS: readonly LoomAgentModelKey[] = ["CLAUDE_4_6_OPUS"];

/** Display labels for effort levels */
export const LOOM_AGENT_EFFORT_LABELS: Record<LoomAgentEffort, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  "non-adaptive": "Non-adaptive",
};
