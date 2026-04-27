import type { AvailableAction, PhaseResult } from "../../../sdk";
import { createGameFactories } from "../../../sdk";
import type { GameAction, SystemStabilityState } from "../state";
import {
  calculateScenarioStability,
  countNegativeConnections,
  getConnectionCost,
  getScenarioBudget,
  getScenarioRequiredNegatives,
  isSiltConnected,
} from "./helpers";

const { phase, action } = createGameFactories<SystemStabilityState, GameAction>();

export const phases = {
  building: phase({
    async getActions(_services, state, _playerId): Promise<AvailableAction<GameAction>[]> {
      const actions: AvailableAction<GameAction>[] = [];

      // Generate all possible add_connection actions
      for (let i = 0; i < state.nodes.length; i++) {
        for (let j = i + 1; j < state.nodes.length; j++) {
          const fromId = state.nodes[i].id;
          const toId = state.nodes[j].id;

          // Check if connection already exists
          const exists = state.connections.some(
            (c) =>
              (c.fromId === fromId && c.toId === toId) || (c.fromId === toId && c.toId === fromId),
          );

          if (!exists) {
            const cost = getConnectionCost(state, fromId, toId);
            if (state.connectionBudgetSpent + cost <= state.connectionBudget) {
              const fromNode = state.nodes.find((n) => n.id === fromId);
              const toNode = state.nodes.find((n) => n.id === toId);
              actions.push(
                action({
                  name: "add_connection",
                  label: `Connect ${fromNode?.label} to ${toNode?.label}`,
                  data: { fromId, toId },
                }),
              );
            }
          }
        }
      }

      // Remove connection actions
      for (const conn of state.connections) {
        const fromNode = state.nodes.find((n) => n.id === conn.fromId);
        const toNode = state.nodes.find((n) => n.id === conn.toId);
        actions.push(
          action({
            name: "remove_connection",
            label: `Remove ${fromNode?.label} ↔ ${toNode?.label}`,
            data: { connectionId: conn.id },
          }),
        );
      }

      // Submit action - requires connections, meeting negative requirement, AND silt connected if active
      const negativeConnectionsMet =
        countNegativeConnections(state) >= state.requiredNegativeConnections;
      const siltRequirementMet = !state.siltActive || isSiltConnected(state);

      if (state.connections.length > 0 && negativeConnectionsMet && siltRequirementMet) {
        actions.push(action({ name: "submit_network", label: "Test Network" }));
      }

      return actions;
    },

    async onAction(
      _services,
      state,
      _playerId,
      action,
    ): Promise<PhaseResult<SystemStabilityState>> {
      if (action.name === "add_connection") {
        const { fromId, toId } = action.data;
        const cost = getConnectionCost(state, fromId, toId);

        // Validate budget
        if (state.connectionBudgetSpent + cost > state.connectionBudget) {
          return { state };
        }

        // Add connection
        const id = `conn-${state.connections.length}`;
        state.connections.push({ id, fromId, toId, cost });
        state.connectionBudgetSpent += cost;

        return { state };
      }

      if (action.name === "remove_connection") {
        const { connectionId } = action.data;
        const conn = state.connections.find((c) => c.id === connectionId);

        if (conn) {
          state.connections = state.connections.filter((c) => c.id !== connectionId);
          state.connectionBudgetSpent -= conn.cost;
        }

        return { state };
      }

      if (action.name === "submit_network") {
        state.phase = "scenario";
        return { state, reset: "scenario" };
      }

      return { state };
    },
  }),

  scenario: phase({
    async onEnter(services, state) {
      // Calculate result for current scenario
      const scenario = state.scenarios[state.currentScenarioIndex];
      const { stability, breakdown } = calculateScenarioStability(state, scenario);
      const passed = stability >= scenario.threshold;

      state.scenarioResult = { passed, stability, breakdown };
      state.phase = "result";

      // Calculate score
      const score = passed
        ? Math.max(0, stability * 10 + (stability - scenario.threshold) * 5)
        : Math.max(0, stability * 2);

      state.roundScores.push(score);
      state.totalScore += score;

      if (passed) {
        await services.events.toast({ message: "System Stable!", type: "success" });
        await services.events.playSound("chime");
      } else {
        await services.events.toast({ message: "System Unstable!", type: "error" });
        await services.events.playSound("buzz");
      }

      return { state };
    },

    async getActions(_services, _state, _playerId): Promise<AvailableAction<GameAction>[]> {
      return [action({ name: "acknowledge_result", label: "Continue" })];
    },

    async onAction(services, state, playerId, action): Promise<PhaseResult<SystemStabilityState>> {
      if (action.name === "acknowledge_result") {
        // Check if game is complete
        if (state.round >= state.maxRounds) {
          return {
            state,
            complete: true,
            results: [{ playerId, outcome: "complete", score: state.totalScore }],
          };
        }

        // Set up next round
        state.round++;
        state.currentScenarioIndex++;
        state.connections = [];
        state.connectionBudgetSpent = 0;
        state.scenarioResult = null;
        state.phase = "building";

        // Set budget and required negatives based on next scenario's severity
        const nextScenario = state.scenarios[state.currentScenarioIndex];
        if (nextScenario) {
          state.connectionBudget = getScenarioBudget(nextScenario.severity);
          state.requiredNegativeConnections = getScenarioRequiredNegatives(nextScenario.severity);
        }

        // Roll for Silt appearance (1 in 20 chance)
        const siltRoll = await services.random.randomInt(1, 20);
        state.siltActive = siltRoll === 1;

        return { state, reset: "building" };
      }

      return { state };
    },
  }),
};
