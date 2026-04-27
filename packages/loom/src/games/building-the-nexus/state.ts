import { GameState, type Player } from "../../sdk";

// Node types and their categories
export type NodeCategory = "foundation" | "operational" | "corruptive" | "universal_negative";

export interface GameNode {
  id: string;
  label: string;
  category: NodeCategory;
  weight: number; // Base stability contribution
  x: number; // Position percentage 0-100
  y: number; // Position percentage 0-100
  description: string;
}

export interface Connection {
  id: string;
  fromId: string;
  toId: string;
  cost: number;
}

export interface Scenario {
  id: string;
  title: string;
  description: string;
  // Node IDs that are tested by this scenario
  testedNodes: string[];
  // Minimum stability needed to pass
  threshold: number;
  // Bonus/penalty modifiers for specific connections
  connectionModifiers: { fromId: string; toId: string; modifier: number }[];
  // Scenario difficulty (1-5): determines budget and required negative connections
  // 1 = minor (budget: 4, negatives: 1)
  // 3 = moderate (budget: 7, negatives: 2)
  // 5 = severe (budget: 10, negatives: 4)
  severity: 1 | 2 | 3 | 4 | 5;
}

// Defines synergies and conflicts between node pairs
export interface NodeInteraction {
  nodeA: string;
  nodeB: string;
  type: "synergy" | "conflict";
  stabilityModifier: number; // Positive for synergy, negative for conflict
  description: string;
}

export class SystemStabilityState extends GameState {
  players: Player[] = [];

  // Game configuration
  nodes: GameNode[] = [];
  interactions: NodeInteraction[] = [];
  scenarios: Scenario[] = [];

  // Current game state
  connections: Connection[] = [];
  connectionBudget = 10;
  connectionBudgetSpent = 0;

  // Required negative connections (free but mandatory)
  requiredNegativeConnections = 2;

  // Silt appears randomly (1:20 chance) and must be connected when active
  siltActive = false;

  // Phase tracking
  phase: "building" | "scenario" | "result" = "building";
  currentScenarioIndex = 0;
  scenarioResult: { passed: boolean; stability: number; breakdown: string[] } | null = null;

  // Round tracking
  round = 1;
  maxRounds = 3;
  totalScore = 0;
  roundScores: number[] = [];
}

export interface ClientNode extends GameNode {
  isConnected: boolean;
  connectionCount: number;
}

export interface ClientConnection {
  id: string;
  fromId: string;
  toId: string;
  cost: number;
  synergy: number; // Net stability modifier from this connection
}

export interface SystemStabilityClientState {
  nodes: ClientNode[];
  connections: ClientConnection[];
  interactions: NodeInteraction[];
  connectionBudget: number;
  connectionBudgetSpent: number;
  budgetRemaining: number;

  // Required negative connections tracking
  requiredNegativeConnections: number;
  currentNegativeConnections: number;
  negativeConnectionsMet: boolean;

  // Silt tracking
  siltActive: boolean;
  siltConnected: boolean;

  phase: "building" | "scenario" | "result";

  // Current scenario (hidden until reveal)
  scenario: Scenario | null;
  scenarioResult: { passed: boolean; stability: number; breakdown: string[] } | null;

  round: number;
  maxRounds: number;
  totalScore: number;
  roundScores: number[];

  // Calculated current stability
  currentStability: number;
}

// Actions
export type BuildingAction =
  | { name: "add_connection"; data: { fromId: string; toId: string } }
  | { name: "remove_connection"; data: { connectionId: string } }
  | { name: "submit_network" };

export type ScenarioAction = { name: "acknowledge_result" };

export type GameAction = BuildingAction | ScenarioAction;
