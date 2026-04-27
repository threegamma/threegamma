import type { Game } from "../../sdk";
import {
  calculateConnectionSynergy,
  calculateStability,
  countNegativeConnections,
  getScenarioBudget,
  getScenarioRequiredNegatives,
  INTERACTIONS,
  isSiltConnected,
  NODES,
  SCENARIOS,
} from "./server/helpers";
import { phases } from "./server/phases";
import type { GameAction, SystemStabilityClientState } from "./state";
import { SystemStabilityState } from "./state";

const game: Game<SystemStabilityState, GameAction, SystemStabilityClientState> = {
  manifest: {
    name: "Building The Nexus",
    minPlayers: 1,
    maxPlayers: 1,
    leaderboardMode: "competitive",
    playStyle: "standard",
    description: {
      overview:
        "Manage the life-web of humanity's last colony. Every connection is a choice between survival and compromise.",
      goal: "Build stable systems that can weather crises—from resource famines to dome breaches.",
      gameplay: [
        "Each round reveals a crisis—its severity determines your budget and required compromises",
        "Connect life support, rationing, and communications—but shortcuts and black markets creep in",
        "Severe crises give more resources but demand more dangerous trade-offs",
      ],
      end: "Survive three crises. Your total stability determines the colony's fate.",
    },
    assets: {
      images: {
        "node-foundation": {
          description:
            "Glowing blue-white hexagonal node icon representing core life support systems in a post-apocalyptic dome colony, clean sci-fi style with subtle pulse effect",
        },
        "node-operational": {
          description:
            "Amber/orange hexagonal node icon representing colony operations like scouting and watch rotation, weathered industrial sci-fi style",
        },
        "node-corruptive": {
          description:
            "Dark red hexagonal node icon representing survival compromises like shortcuts and black markets, cracked and corroded sci-fi style",
        },
        "node-silt": {
          description:
            "Sickly yellow-brown hexagonal node icon representing toxic radioactive dust, particles swirling within, hazmat warning aesthetic",
        },
      },
    },
  },

  runtime: {
    phases,
    initialPhase: "building",

    setup: async (services, players) => {
      const state = new SystemStabilityState();
      state.players = players;

      // Initialize nodes with positions
      state.nodes = NODES.map((node, i) => ({
        ...node,
        // Arrange in a circular pattern
        x: 50 + 35 * Math.cos((2 * Math.PI * i) / NODES.length - Math.PI / 2),
        y: 50 + 35 * Math.sin((2 * Math.PI * i) / NODES.length - Math.PI / 2),
      }));

      state.interactions = INTERACTIONS;
      state.scenarios = SCENARIOS;

      // Shuffle scenarios and pick one for this round
      const shuffled = await services.random.shuffle([...SCENARIOS]);
      state.scenarios = shuffled;
      state.currentScenarioIndex = 0;

      // Set budget and required negatives based on first scenario's severity
      const firstScenario = shuffled[0];
      state.connectionBudget = getScenarioBudget(firstScenario.severity);
      state.requiredNegativeConnections = getScenarioRequiredNegatives(firstScenario.severity);

      // Roll for Silt appearance (1 in 20 chance)
      const siltRoll = await services.random.randomInt(1, 20);
      state.siltActive = siltRoll === 1;

      return state;
    },

    clientState: (state, _viewerId, _isComplete) => {
      const stability = calculateStability(state);

      const clientNodes = state.nodes.map((node) => {
        const connectionCount = state.connections.filter(
          (c) => c.fromId === node.id || c.toId === node.id,
        ).length;
        return {
          ...node,
          isConnected: connectionCount > 0,
          connectionCount,
        };
      });

      const clientConnections = state.connections.map((conn) => ({
        ...conn,
        synergy: calculateConnectionSynergy(state, conn.fromId, conn.toId),
      }));

      // Always show the current scenario so player knows what they're building for
      const scenario = state.scenarios[state.currentScenarioIndex] ?? null;

      const currentNegativeConnections = countNegativeConnections(state);

      return {
        nodes: clientNodes,
        connections: clientConnections,
        interactions: state.interactions,
        connectionBudget: state.connectionBudget,
        connectionBudgetSpent: state.connectionBudgetSpent,
        budgetRemaining: state.connectionBudget - state.connectionBudgetSpent,
        requiredNegativeConnections: state.requiredNegativeConnections,
        currentNegativeConnections,
        negativeConnectionsMet: currentNegativeConnections >= state.requiredNegativeConnections,
        siltActive: state.siltActive,
        siltConnected: isSiltConnected(state),
        phase: state.phase,
        scenario,
        scenarioResult: state.scenarioResult,
        round: state.round,
        maxRounds: state.maxRounds,
        totalScore: state.totalScore,
        roundScores: state.roundScores,
        currentStability: stability,
      };
    },
  },
};

export default game;
