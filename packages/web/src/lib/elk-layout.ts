import type { Edge, Node } from "@xyflow/react";
import ELK from "elkjs/lib/elk.bundled.js";

const elk = new ELK();

export const getLayoutedElements = (nodes: Node[], edges: Edge[], direction = "DOWN") => {
  const isHorizontal = direction === "RIGHT";

  const graph = {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": direction,
      "elk.spacing.nodeNode": "50",
      "elk.layered.spacing.nodeNodeBetweenLayers": "60",
      "elk.spacing.componentComponent": "30",
      "elk.spacing.edgeNode": "15",
    },
    children: nodes.map((node) => {
      // Calculate dynamic dimensions based on node content
      const baseWidth = 220;
      const baseHeight = 120;

      // Estimate height based on inputs/outputs
      const inputs = node.data?.inputs;
      const outputs = node.data?.outputs;
      const inputCount = Array.isArray(inputs) ? inputs.length : 0;
      const outputCount = Array.isArray(outputs) ? outputs.length : 0;
      const totalPins = Math.max(inputCount, outputCount);

      // Add height for each pin row (approximately 25px per pin)
      const dynamicHeight = baseHeight + totalPins * 25;

      return {
        ...node,
        targetPosition: isHorizontal ? "left" : "top",
        sourcePosition: isHorizontal ? "right" : "bottom",
        width: baseWidth,
        height: Math.max(dynamicHeight, 150), // Minimum height of 150
      };
    }),
    edges: edges.map((edge) => ({
      id: edge.id,
      sources: [edge.source],
      targets: [edge.target],
    })),
  };

  return elk
    .layout(graph)
    .then((layoutedGraph) => ({
      nodes:
        layoutedGraph.children?.map((node) => ({
          ...node,
          position: { x: node.x || 0, y: node.y || 0 },
        })) || [],
      edges: edges, // Return original React Flow edges, not ELK edges
    }))
    .catch((error) => {
      console.error("ELK layout error:", error);
      return { nodes, edges };
    });
};
