import {
  Button,
  GameShell,
  useAction,
  useGameState,
  useTutorialHints,
} from "@fifth-door/loom-client";
import { AnimatePresence, motion } from "framer-motion";
import React from "react";
import type {
  ClientConnection,
  ClientNode,
  GameAction,
  SystemStabilityClientState,
} from "../state";
import { useStabilityStore } from "./store";

const TUTORIAL_HINTS = [
  {
    id: "tutorial-nodes",
    hint: "Tap a system to select it, then tap another to link them. Build your colony's life-web!",
  },
  {
    id: "tutorial-resources",
    hint: "Each link costs resources. The colony can only spare so much.",
  },
  { id: "tutorial-stability", hint: "Your colony's stability. Keep it high or people die." },
];

export default function SystemStabilityClient() {
  const { state, viewerId, isComplete } = useGameState<SystemStabilityClientState>();
  const sync = useStabilityStore((s) => s.sync);
  const storeState = useStabilityStore((s) => s.state);

  useTutorialHints(TUTORIAL_HINTS);

  React.useEffect(() => {
    sync(state, viewerId, isComplete);
  }, [state, viewerId, isComplete, sync]);

  return (
    <GameShell headerContent={<HeaderContent />}>
      <div className="flex flex-col h-full">
        {storeState.phase === "building" ? <BuildingPhase /> : <ScenarioPhase />}
      </div>
    </GameShell>
  );
}

function HeaderContent() {
  const state = useStabilityStore((s) => s.state);

  return (
    <div className="flex items-center gap-4 text-sm">
      <span className="font-medium">
        Crisis {state.round}/{state.maxRounds}
      </span>
      <span id="tutorial-stability" className="font-bold">
        Nexus: {state.currentStability}
      </span>
    </div>
  );
}

function BuildingPhase() {
  const state = useStabilityStore((s) => s.state);
  const action = useAction<GameAction>();
  const selectedNodeId = useStabilityStore((s) => s.selectedNodeId);
  const selectNode = useStabilityStore((s) => s.selectNode);

  const handleNodeClick = (nodeId: string) => {
    if (!selectedNodeId) {
      selectNode(nodeId);
      return;
    }

    if (selectedNodeId === nodeId) {
      selectNode(null);
      return;
    }

    // Try to create connection
    const connectionExists = state.connections.some(
      (c) =>
        (c.fromId === selectedNodeId && c.toId === nodeId) ||
        (c.fromId === nodeId && c.toId === selectedNodeId),
    );

    if (connectionExists) {
      // Remove connection
      const conn = state.connections.find(
        (c) =>
          (c.fromId === selectedNodeId && c.toId === nodeId) ||
          (c.fromId === nodeId && c.toId === selectedNodeId),
      );
      if (conn) {
        void action("remove_connection", { connectionId: conn.id });
      }
    } else {
      // Add connection
      void action("add_connection", { fromId: selectedNodeId, toId: nodeId });
    }
    selectNode(null);
  };

  const handleSubmit = () => {
    void action("submit_network");
  };

  const severityLabels = ["", "Minor", "Low", "Moderate", "High", "Severe"];
  const severityColors = [
    "",
    "text-game-success",
    "text-game-success",
    "text-game-warning",
    "text-game-error",
    "text-game-error",
  ];

  return (
    <>
      {/* Scenario Banner */}
      {state.scenario && (
        <div className="px-3 py-2 bg-game-primary text-game-contrast">
          <div className="flex items-center justify-between mb-1">
            <span className="font-bold text-sm">{state.scenario.title}</span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full bg-game-contrast/20 ${severityColors[state.scenario.severity]}`}
            >
              {severityLabels[state.scenario.severity]}
            </span>
          </div>
          <p className="text-xs text-game-contrast/80 leading-snug">{state.scenario.description}</p>
          <div className="flex items-center gap-3 mt-1 text-xs text-game-contrast/70">
            <span>
              Target: <strong className="text-game-contrast">{state.scenario.threshold}</strong>
            </span>
            <span>•</span>
            <span>
              Tests:{" "}
              {state.scenario.testedNodes
                .slice(0, 3)
                .map((id) => {
                  const node = state.nodes.find((n) => n.id === id);
                  return node?.label || id;
                })
                .join(", ")}
              {state.scenario.testedNodes.length > 3 ? "..." : ""}
            </span>
          </div>
        </div>
      )}

      {/* Status Bar */}
      <div className="px-3 py-2 bg-game-secondary">
        <div id="tutorial-resources" className="flex justify-between text-sm mb-1">
          <span className="text-game-warning font-semibold">
            Resources: {state.budgetRemaining}/{state.connectionBudget}
          </span>
          <span>Links: {state.connections.length}</span>
        </div>
        <div
          className={`flex items-center gap-2 text-xs ${
            state.negativeConnectionsMet ? "text-game-success" : "text-game-warning"
          }`}
        >
          <span className="font-medium">
            ⚠ Compromises: {state.currentNegativeConnections}/{state.requiredNegativeConnections}{" "}
            required
          </span>
          {state.negativeConnectionsMet && <span>✓</span>}
        </div>
        {state.siltActive && (
          <div
            className={`flex items-center gap-2 text-xs mt-1 ${
              state.siltConnected ? "text-game-success" : "text-game-error"
            }`}
          >
            <span className="font-medium">☠ TOXIC DUST BREACH — must integrate contamination!</span>
            {state.siltConnected && <span>✓</span>}
          </div>
        )}
      </div>

      <div className="flex-1 min-h-0 relative" id="tutorial-nodes">
        <NetworkGraph
          nodes={state.nodes}
          connections={state.connections}
          selectedNodeId={selectedNodeId}
          onNodeClick={handleNodeClick}
        />
      </div>

      <div className="p-3 bg-game-secondary">
        <Button
          onClick={handleSubmit}
          disabled={
            state.connections.length === 0 ||
            !state.negativeConnectionsMet ||
            (state.siltActive && !state.siltConnected)
          }
          className="w-full"
        >
          {state.siltActive && !state.siltConnected
            ? "☠ Integrate Toxic Dust first"
            : !state.negativeConnectionsMet
              ? `Accept ${state.requiredNegativeConnections - state.currentNegativeConnections} more compromise(s)`
              : "Face the Crisis"}
        </Button>
      </div>
    </>
  );
}

function ScenarioPhase() {
  const state = useStabilityStore((s) => s.state);
  const action = useAction<GameAction>();
  const isComplete = useStabilityStore((s) => s.isComplete);

  const handleContinue = () => {
    void action("acknowledge_result");
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 min-h-0 overflow-y-auto p-4">
        {state.scenario && (
          <div className="mb-4">
            <h2 className="text-xl font-bold text-game-text mb-2">{state.scenario.title}</h2>
            <p className="text-game-text-muted text-sm">{state.scenario.description}</p>
            <div className="mt-3 text-sm">
              <span className="text-game-text-muted">Stability Required: </span>
              <span className="font-bold text-game-text">{state.scenario.threshold}</span>
            </div>
          </div>
        )}

        {state.scenarioResult && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-4 rounded-lg ${
              state.scenarioResult.passed
                ? "bg-game-success/20 border border-game-success"
                : "bg-game-error/20 border border-game-error"
            }`}
          >
            <div className="text-center mb-4">
              <div className="text-3xl font-bold text-game-text">
                {state.scenarioResult.stability}
              </div>
              <div
                className={`text-sm ${
                  state.scenarioResult.passed ? "text-game-success" : "text-game-error"
                }`}
              >
                {state.scenarioResult.passed ? "COLONY SURVIVES" : "SYSTEMS FAILING"}
              </div>
            </div>

            <div className="space-y-1 text-sm">
              {state.scenarioResult.breakdown.map((line, i) => (
                <div
                  key={i}
                  className={`${
                    line.includes("+")
                      ? "text-game-success"
                      : line.includes("-")
                        ? "text-game-error"
                        : "text-game-text"
                  }`}
                >
                  {line}
                </div>
              ))}
            </div>

            <div className="mt-4 pt-4 border-t border-game-border text-center">
              <div className="text-sm text-game-text-muted">Round Score</div>
              <div className="text-2xl font-bold text-game-text">
                +{state.roundScores[state.roundScores.length - 1] || 0}
              </div>
              <div className="text-sm text-game-text-muted mt-1">Total: {state.totalScore}</div>
            </div>
          </motion.div>
        )}
      </div>

      {!isComplete && (
        <div className="p-3 bg-game-secondary">
          <Button onClick={handleContinue} className="w-full">
            {state.round >= state.maxRounds ? "Colony's Fate" : "Next Crisis"}
          </Button>
        </div>
      )}
    </div>
  );
}

interface NetworkGraphProps {
  nodes: ClientNode[];
  connections: ClientConnection[];
  selectedNodeId: string | null;
  onNodeClick: (nodeId: string) => void;
}

function NetworkGraph({ nodes, connections, selectedNodeId, onNodeClick }: NetworkGraphProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [size, setSize] = React.useState({ width: 0, height: 0 });

  React.useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        setSize({
          width: containerRef.current.offsetWidth,
          height: containerRef.current.offsetHeight,
        });
      }
    };
    updateSize();
    window.addEventListener("resize", updateSize);
    return () => window.removeEventListener("resize", updateSize);
  }, []);

  const getNodePosition = (node: ClientNode) => ({
    x: (node.x / 100) * size.width,
    y: (node.y / 100) * size.height,
  });

  const getCategoryColor = (category: ClientNode["category"]) => {
    switch (category) {
      case "foundation":
        return "bg-game-node-foundation";
      case "operational":
        return "bg-game-node-operational";
      case "corruptive":
        return "bg-game-node-corruptive";
      case "universal_negative":
        return "bg-game-node-silt";
    }
  };

  const getCategoryBorder = (category: ClientNode["category"]) => {
    switch (category) {
      case "foundation":
        return "border-game-node-foundation";
      case "operational":
        return "border-game-node-operational";
      case "corruptive":
        return "border-game-node-corruptive";
      case "universal_negative":
        return "border-game-node-silt";
    }
  };

  return (
    <div ref={containerRef} className="absolute inset-0 overflow-hidden">
      {/* Connection lines */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden="true">
        <AnimatePresence>
          {connections.map((conn) => {
            const fromNode = nodes.find((n) => n.id === conn.fromId);
            const toNode = nodes.find((n) => n.id === conn.toId);
            if (!fromNode || !toNode) return null;

            const from = getNodePosition(fromNode);
            const to = getNodePosition(toNode);
            const isPositive = conn.synergy > 0;
            const isNegative = conn.synergy < 0;

            return (
              <motion.line
                key={conn.id}
                initial={{ pathLength: 0, opacity: 0 }}
                animate={{ pathLength: 1, opacity: 1 }}
                exit={{ pathLength: 0, opacity: 0 }}
                x1={from.x}
                y1={from.y}
                x2={to.x}
                y2={to.y}
                stroke={
                  isPositive
                    ? "var(--game-success)"
                    : isNegative
                      ? "var(--game-error)"
                      : "var(--game-border)"
                }
                strokeWidth={isPositive || isNegative ? 3 : 2}
                strokeDasharray={isNegative ? "5,5" : undefined}
              />
            );
          })}
        </AnimatePresence>
      </svg>

      {/* Nodes */}
      {nodes.map((node) => {
        const pos = getNodePosition(node);
        const isSelected = selectedNodeId === node.id;
        const isConnectable = selectedNodeId !== null && selectedNodeId !== node.id;

        return (
          <motion.button
            key={node.id}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className={`absolute transform -translate-x-1/2 -translate-y-1/2 w-16 h-16 rounded-full 
              flex flex-col items-center justify-center
              border-2 ${getCategoryBorder(node.category)}
              ${isSelected ? "ring-4 ring-game-interactive" : ""}
              ${isConnectable ? "ring-2 ring-game-interactive/50" : ""}
              transition-all duration-200 touch-manipulation`}
            style={{ left: pos.x, top: pos.y }}
            onClick={() => onNodeClick(node.id)}
          >
            <div
              className={`w-full h-full rounded-full ${getCategoryColor(node.category)} 
              flex flex-col items-center justify-center p-1`}
            >
              <span className="text-[8px] font-bold text-game-contrast text-center leading-tight">
                {node.label}
              </span>
              <span className="text-[10px] text-game-contrast/70">
                {node.weight > 0 ? `+${node.weight}` : node.weight}
              </span>
            </div>
            {node.isConnected && (
              <div
                className="absolute -top-1 -right-1 w-4 h-4 bg-game-success rounded-full 
                flex items-center justify-center text-[10px] text-game-background font-bold"
              >
                {node.connectionCount}
              </div>
            )}
          </motion.button>
        );
      })}
    </div>
  );
}
