import type { GameNode, NodeInteraction, Scenario, SystemStabilityState } from "../state";

// Foundation nodes - core life support systems
export const FOUNDATION_NODES: Omit<GameNode, "x" | "y">[] = [
  {
    id: "life_support",
    label: "Life Support",
    category: "foundation",
    weight: 4,
    description: "Air recyclers, water purifiers, heat exchangers—keeping everyone breathing",
  },
  {
    id: "rationing",
    label: "Rationing",
    category: "foundation",
    weight: 3,
    description: "Fair distribution of food, water, and medicine to all sectors",
  },
  {
    id: "comm_links",
    label: "Comm-Links",
    category: "foundation",
    weight: 4,
    description: "Open communication channels between all colony sectors",
  },
  {
    id: "chain_of_command",
    label: "Chain of Command",
    category: "foundation",
    weight: 3,
    description: "Clear leadership and responsibility when crises hit",
  },
];

// Operational nodes - colony procedures
export const OPERATIONAL_NODES: Omit<GameNode, "x" | "y">[] = [
  {
    id: "hazard_alerts",
    label: "Hazard Alerts",
    category: "operational",
    weight: 2,
    description: "Early warning systems for breaches, toxins, and threats",
  },
  {
    id: "scouting",
    label: "Scouting Parties",
    category: "operational",
    weight: 2,
    description: "Teams that venture outside to assess dangers and find resources",
  },
  {
    id: "watch_rotation",
    label: "Watch Rotation",
    category: "operational",
    weight: 2,
    description: "Round-the-clock monitoring of critical systems",
  },
  {
    id: "colony_records",
    label: "Colony Records",
    category: "operational",
    weight: 2,
    description: "Documentation of supplies, births, deaths, and decisions",
  },
];

// Corruptive nodes - survival pressures that compromise the colony
export const CORRUPTIVE_NODES: Omit<GameNode, "x" | "y">[] = [
  {
    id: "shortcuts",
    label: "Shortcuts",
    category: "corruptive",
    weight: -2,
    description: "Cutting corners to save time—until something breaks",
  },
  {
    id: "black_market",
    label: "Black Market",
    category: "corruptive",
    weight: -3,
    description: "Hidden trades that bypass rationing and breed inequality",
  },
  {
    id: "deferred_maintenance",
    label: "Deferred Maintenance",
    category: "corruptive",
    weight: -2,
    description: "Ignoring repairs until the problem becomes a catastrophe",
  },
  {
    id: "hoarding",
    label: "Hoarding",
    category: "corruptive",
    weight: -3,
    description: "Stockpiling resources while others go without",
  },
];

// Toxic Dust - the ever-present environmental threat
export const SILT_NODE: Omit<GameNode, "x" | "y"> = {
  id: "silt",
  label: "Toxic Dust",
  category: "universal_negative",
  weight: -5,
  description:
    "Radioactive particles seeping through every crack, corroding filters and lungs alike",
};

export const NODES: Omit<GameNode, "x" | "y">[] = [
  ...FOUNDATION_NODES,
  ...OPERATIONAL_NODES,
  ...CORRUPTIVE_NODES,
  SILT_NODE,
];

// Define interactions between nodes
export const INTERACTIONS: NodeInteraction[] = [
  // Foundation synergies - life systems working together
  {
    nodeA: "life_support",
    nodeB: "comm_links",
    type: "synergy",
    stabilityModifier: 3,
    description: "Communication helps coordinate life support emergencies",
  },
  {
    nodeA: "life_support",
    nodeB: "chain_of_command",
    type: "synergy",
    stabilityModifier: 3,
    description: "Leadership keeps critical systems prioritized",
  },
  {
    nodeA: "rationing",
    nodeB: "chain_of_command",
    type: "synergy",
    stabilityModifier: 2,
    description: "Clear authority enforces fair distribution",
  },
  {
    nodeA: "comm_links",
    nodeB: "chain_of_command",
    type: "synergy",
    stabilityModifier: 3,
    description: "Orders travel fast through open channels",
  },

  // Foundation-Operational synergies
  {
    nodeA: "comm_links",
    nodeB: "hazard_alerts",
    type: "synergy",
    stabilityModifier: 2,
    description: "Alerts spread fast through open comms",
  },
  {
    nodeA: "rationing",
    nodeB: "colony_records",
    type: "synergy",
    stabilityModifier: 2,
    description: "Good records prevent rationing fraud",
  },
  {
    nodeA: "chain_of_command",
    nodeB: "watch_rotation",
    type: "synergy",
    stabilityModifier: 2,
    description: "Clear leadership ensures watchmen stay vigilant",
  },
  {
    nodeA: "life_support",
    nodeB: "scouting",
    type: "synergy",
    stabilityModifier: 2,
    description: "Scouts find parts to keep systems running",
  },

  // Foundation-Corruptive conflicts - survival pressures vs systems
  {
    nodeA: "life_support",
    nodeB: "shortcuts",
    type: "conflict",
    stabilityModifier: -4,
    description: "Shortcuts in life support maintenance cost lives",
  },
  {
    nodeA: "life_support",
    nodeB: "hoarding",
    type: "conflict",
    stabilityModifier: -3,
    description: "Hoarded filters mean others suffocate",
  },
  {
    nodeA: "comm_links",
    nodeB: "black_market",
    type: "conflict",
    stabilityModifier: -5,
    description: "Black markets thrive on secrecy, not open comms",
  },
  {
    nodeA: "chain_of_command",
    nodeB: "black_market",
    type: "conflict",
    stabilityModifier: -4,
    description: "Underground trading undermines authority",
  },
  {
    nodeA: "rationing",
    nodeB: "shortcuts",
    type: "conflict",
    stabilityModifier: -3,
    description: "Shortcuts in rationing breed resentment",
  },
  {
    nodeA: "rationing",
    nodeB: "hoarding",
    type: "conflict",
    stabilityModifier: -4,
    description: "Hoarders destroy the rationing system",
  },
  {
    nodeA: "scouting",
    nodeB: "shortcuts",
    type: "conflict",
    stabilityModifier: -3,
    description: "Rushing scouts miss dangers—and don't come back",
  },
  {
    nodeA: "watch_rotation",
    nodeB: "deferred_maintenance",
    type: "conflict",
    stabilityModifier: -3,
    description: "Unmaintained sensors blind the watch",
  },
  {
    nodeA: "chain_of_command",
    nodeB: "deferred_maintenance",
    type: "conflict",
    stabilityModifier: -4,
    description: "Ignored repairs undermine leadership credibility",
  },

  // Toxic Dust corrupts everything
  {
    nodeA: "silt",
    nodeB: "life_support",
    type: "conflict",
    stabilityModifier: -6,
    description: "Dust clogs filters—people start coughing, then dying",
  },
  {
    nodeA: "silt",
    nodeB: "rationing",
    type: "conflict",
    stabilityModifier: -5,
    description: "Contaminated supplies become worthless",
  },
  {
    nodeA: "silt",
    nodeB: "comm_links",
    type: "conflict",
    stabilityModifier: -6,
    description: "Dust corrodes antenna arrays",
  },
  {
    nodeA: "silt",
    nodeB: "chain_of_command",
    type: "conflict",
    stabilityModifier: -5,
    description: "Panic spreads faster than clear orders",
  },
  {
    nodeA: "silt",
    nodeB: "hazard_alerts",
    type: "conflict",
    stabilityModifier: -4,
    description: "Sensors choked with dust give false readings",
  },
  {
    nodeA: "silt",
    nodeB: "scouting",
    type: "conflict",
    stabilityModifier: -4,
    description: "Scouts can't see through the haze",
  },
  {
    nodeA: "silt",
    nodeB: "watch_rotation",
    type: "conflict",
    stabilityModifier: -4,
    description: "Visibility drops to zero in dust storms",
  },
  {
    nodeA: "silt",
    nodeB: "colony_records",
    type: "conflict",
    stabilityModifier: -3,
    description: "Dust corrodes storage drives",
  },

  // Corruptive amplifications - bad + bad = disaster
  {
    nodeA: "black_market",
    nodeB: "deferred_maintenance",
    type: "synergy",
    stabilityModifier: -2,
    description: "Stolen parts never get replaced",
  },
  {
    nodeA: "shortcuts",
    nodeB: "hoarding",
    type: "synergy",
    stabilityModifier: -2,
    description: "Quick fixes with hoarded supplies help no one",
  },
  {
    nodeA: "black_market",
    nodeB: "hoarding",
    type: "synergy",
    stabilityModifier: -2,
    description: "Hoarders feed the black market",
  },
];

// Scenarios - survival crises that test the colony
// Severity determines budget and required negative connections:
// 1 = minor (budget: 4, negatives: 1)
// 2 = low (budget: 5, negatives: 1)
// 3 = moderate (budget: 7, negatives: 2)
// 4 = high (budget: 8, negatives: 3)
// 5 = severe (budget: 10, negatives: 4)
export const SCENARIOS: Scenario[] = [
  {
    id: "sector_patrol",
    title: "Sector Patrol",
    description: "Routine check of the outer sectors. Keep systems running, keep people calm.",
    testedNodes: ["colony_records", "watch_rotation"],
    threshold: 6,
    connectionModifiers: [{ fromId: "colony_records", toId: "watch_rotation", modifier: 2 }],
    severity: 1,
  },
  {
    id: "resource_famine",
    title: "Resource Famine",
    description:
      "Scouts returned empty-handed. The colony must stretch supplies further than ever.",
    testedNodes: ["rationing", "life_support", "scouting"],
    threshold: 8,
    connectionModifiers: [
      { fromId: "rationing", toId: "life_support", modifier: 3 },
      { fromId: "shortcuts", toId: "rationing", modifier: -4 },
    ],
    severity: 2,
  },
  {
    id: "supply_shortage",
    title: "Supply Shortage Exposed",
    description:
      "Someone leaked that reserves are lower than reported. The colony demands answers.",
    testedNodes: ["hazard_alerts", "comm_links", "life_support", "chain_of_command"],
    threshold: 12,
    connectionModifiers: [
      { fromId: "hazard_alerts", toId: "comm_links", modifier: 3 },
      { fromId: "black_market", toId: "life_support", modifier: -5 },
    ],
    severity: 3,
  },
  {
    id: "faction_tensions",
    title: "Faction Tensions",
    description: "Two rival groups want to join the Nexus—but not each other. Diplomacy or force?",
    testedNodes: ["life_support", "rationing", "chain_of_command", "comm_links"],
    threshold: 11,
    connectionModifiers: [
      { fromId: "comm_links", toId: "chain_of_command", modifier: 3 },
      { fromId: "hoarding", toId: "rationing", modifier: -5 },
    ],
    severity: 3,
  },
  {
    id: "council_inspection",
    title: "Council Inspection",
    description:
      "The Elders are reviewing how the Nexus has been managed. Every decision will be scrutinized.",
    testedNodes: ["rationing", "colony_records", "watch_rotation", "chain_of_command"],
    threshold: 14,
    connectionModifiers: [
      { fromId: "colony_records", toId: "chain_of_command", modifier: 4 },
      { fromId: "deferred_maintenance", toId: "watch_rotation", modifier: -5 },
    ],
    severity: 4,
  },
  {
    id: "comm_breach",
    title: "Comm-Link Breach",
    description:
      "Someone's been broadcasting false information. Trust is fracturing across sectors.",
    testedNodes: ["comm_links", "hazard_alerts", "chain_of_command", "colony_records"],
    threshold: 15,
    connectionModifiers: [
      { fromId: "comm_links", toId: "hazard_alerts", modifier: 4 },
      { fromId: "black_market", toId: "comm_links", modifier: -6 },
    ],
    severity: 4,
  },
  {
    id: "ration_riot",
    title: "Ration Riot",
    description: "Sector 7 is refusing to accept their allocation. Violence is spreading.",
    testedNodes: ["comm_links", "chain_of_command", "rationing", "colony_records"],
    threshold: 18,
    connectionModifiers: [
      { fromId: "chain_of_command", toId: "rationing", modifier: 5 },
      { fromId: "hoarding", toId: "chain_of_command", modifier: -7 },
    ],
    severity: 5,
  },
  {
    id: "dome_breach",
    title: "Dome Breach",
    description: "Hull integrity failing in multiple sectors. Toxic dust pouring in. This is it.",
    testedNodes: [
      "life_support",
      "comm_links",
      "chain_of_command",
      "rationing",
      "watch_rotation",
      "hazard_alerts",
    ],
    threshold: 22,
    connectionModifiers: [
      { fromId: "life_support", toId: "chain_of_command", modifier: 5 },
      { fromId: "comm_links", toId: "hazard_alerts", modifier: 4 },
      { fromId: "silt", toId: "life_support", modifier: -8 },
      { fromId: "deferred_maintenance", toId: "life_support", modifier: -6 },
    ],
    severity: 5,
  },
];

/**
 * Calculate the synergy/conflict modifier for a specific connection
 */
export function calculateConnectionSynergy(
  state: SystemStabilityState,
  fromId: string,
  toId: string,
): number {
  let synergy = 0;

  for (const interaction of state.interactions) {
    if (
      (interaction.nodeA === fromId && interaction.nodeB === toId) ||
      (interaction.nodeA === toId && interaction.nodeB === fromId)
    ) {
      synergy += interaction.stabilityModifier;
    }
  }

  return synergy;
}

/**
 * Calculate total system stability
 */
export function calculateStability(state: SystemStabilityState): number {
  // Base stability from connected nodes
  const connectedNodeIds = new Set<string>();
  for (const conn of state.connections) {
    connectedNodeIds.add(conn.fromId);
    connectedNodeIds.add(conn.toId);
  }

  let stability = 0;

  // Add base weights of connected nodes
  for (const nodeId of connectedNodeIds) {
    const node = state.nodes.find((n) => n.id === nodeId);
    if (node) {
      stability += node.weight;
    }
  }

  // Add synergy/conflict modifiers from connections
  for (const conn of state.connections) {
    stability += calculateConnectionSynergy(state, conn.fromId, conn.toId);
  }

  return stability;
}

/**
 * Calculate stability for a specific scenario
 */
export function calculateScenarioStability(
  state: SystemStabilityState,
  scenario: Scenario,
): { stability: number; breakdown: string[] } {
  const breakdown: string[] = [];
  let stability = 0;

  // Count how many tested nodes are connected
  const connectedNodeIds = new Set<string>();
  for (const conn of state.connections) {
    connectedNodeIds.add(conn.fromId);
    connectedNodeIds.add(conn.toId);
  }

  const testedAndConnected = scenario.testedNodes.filter((id) => connectedNodeIds.has(id));

  // Base score from tested nodes
  for (const nodeId of testedAndConnected) {
    const node = state.nodes.find((n) => n.id === nodeId);
    if (node) {
      stability += node.weight;
      breakdown.push(`${node.label}: +${node.weight}`);
    }
  }

  // Missing tested nodes penalty
  const missingNodes = scenario.testedNodes.filter((id) => !connectedNodeIds.has(id));
  if (missingNodes.length > 0) {
    const penalty = missingNodes.length * -2;
    stability += penalty;
    const missingLabels = missingNodes
      .map((id) => state.nodes.find((n) => n.id === id)?.label || id)
      .join(", ");
    breakdown.push(`Missing systems (${missingLabels}): ${penalty}`);
  }

  // Connection synergies/conflicts for tested nodes
  for (const conn of state.connections) {
    const synergy = calculateConnectionSynergy(state, conn.fromId, conn.toId);
    if (synergy !== 0) {
      const fromNode = state.nodes.find((n) => n.id === conn.fromId);
      const toNode = state.nodes.find((n) => n.id === conn.toId);
      if (fromNode && toNode) {
        // Only count if at least one node is in the tested set or is connected to tested nodes
        const isRelevant =
          scenario.testedNodes.includes(conn.fromId) ||
          scenario.testedNodes.includes(conn.toId) ||
          connectedNodeIds.has(conn.fromId) ||
          connectedNodeIds.has(conn.toId);

        if (isRelevant) {
          stability += synergy;
          const sign = synergy > 0 ? "+" : "";
          breakdown.push(`${fromNode.label} ↔ ${toNode.label}: ${sign}${synergy}`);
        }
      }
    }
  }

  // Scenario-specific connection modifiers
  for (const mod of scenario.connectionModifiers) {
    const hasConnection = state.connections.some(
      (c) =>
        (c.fromId === mod.fromId && c.toId === mod.toId) ||
        (c.fromId === mod.toId && c.toId === mod.fromId),
    );
    if (hasConnection) {
      stability += mod.modifier;
      const fromNode = state.nodes.find((n) => n.id === mod.fromId);
      const toNode = state.nodes.find((n) => n.id === mod.toId);
      if (fromNode && toNode) {
        const sign = mod.modifier > 0 ? "+" : "";
        breakdown.push(
          `Crisis bonus (${fromNode.label} ↔ ${toNode.label}): ${sign}${mod.modifier}`,
        );
      }
    }
  }

  return { stability, breakdown };
}

/**
 * Check if a node is negative (corruptive or toxic dust)
 */
export function isNegativeNode(node: GameNode): boolean {
  return node.category === "corruptive" || node.category === "universal_negative";
}

/**
 * Check if a connection involves at least one negative node
 */
export function isNegativeConnection(
  state: SystemStabilityState,
  fromId: string,
  toId: string,
): boolean {
  const fromNode = state.nodes.find((n) => n.id === fromId);
  const toNode = state.nodes.find((n) => n.id === toId);

  if (!fromNode || !toNode) return false;

  return isNegativeNode(fromNode) || isNegativeNode(toNode);
}

/**
 * Count how many negative connections exist
 */
export function countNegativeConnections(state: SystemStabilityState): number {
  return state.connections.filter((c) => isNegativeConnection(state, c.fromId, c.toId)).length;
}

/**
 * Check if Toxic Dust is connected in the current network
 */
export function isSiltConnected(state: SystemStabilityState): boolean {
  return state.connections.some((c) => c.fromId === "silt" || c.toId === "silt");
}

/**
 * Get connection budget for a scenario based on severity
 */
export function getScenarioBudget(severity: 1 | 2 | 3 | 4 | 5): number {
  const budgetMap: Record<number, number> = {
    1: 4, // minor
    2: 5, // low
    3: 7, // moderate
    4: 8, // high
    5: 10, // severe (max)
  };
  return budgetMap[severity];
}

/**
 * Get required negative connections for a scenario based on severity
 */
export function getScenarioRequiredNegatives(severity: 1 | 2 | 3 | 4 | 5): number {
  const negativesMap: Record<number, number> = {
    1: 1, // minor
    2: 1, // low
    3: 2, // moderate
    4: 3, // high
    5: 4, // severe
  };
  return negativesMap[severity];
}

/**
 * Get connection cost based on node categories
 * Negative connections are FREE but required
 */
export function getConnectionCost(
  state: SystemStabilityState,
  fromId: string,
  toId: string,
): number {
  const fromNode = state.nodes.find((n) => n.id === fromId);
  const toNode = state.nodes.find((n) => n.id === toId);

  if (!fromNode || !toNode) return 999;

  // Connections involving negative nodes are FREE
  if (isNegativeNode(fromNode) || isNegativeNode(toNode)) return 0;

  // Positive-to-positive connections cost budget
  return 1;
}
