export interface Scenario {
  id: string;
  name: string;
  /** What to test — high-level description of the gameplay behavior */
  intent: string;
  /** Number of players needed for this scenario */
  playerCount: number;
  /** Whether this is the core gameplay scenario (used for design scoring) */
  isCoreGameplay: boolean;
}

export interface Screenshot {
  label: string;
  playerId: number;
  base64: string;
}

export type StepCategory = "game_bug" | "setup_error" | "test_limitation";

export interface StepResult {
  action: string;
  passed: boolean;
  reasoning: string;
  category?: StepCategory;
}

export interface ScenarioResult {
  scenarioId: string;
  scenarioName: string;
  isCoreGameplay: boolean;
  passed: boolean;
  steps: StepResult[];
  screenshots: Screenshot[];
  error?: string;
  toolCalls: number;
  promptTokens: number;
  completionTokens: number;
}

export interface FaithfulnessOutput {
  score: number;
  scenarios: ScenarioResult[];
  screenshots: Screenshot[];
  extractedScenarioCount: number;
  tokenUsage?: { promptTokens: number; completionTokens: number };
}
