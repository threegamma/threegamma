import type { Edge, Node } from "@xyflow/react";
import dagre from "dagre";

export const getLayoutedElements = (nodes: Node[], edges: Edge[], direction = "TB") => {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));

  const nodeWidth = 220;
  const nodeHeight = 150;

  dagreGraph.setGraph({
    rankdir: direction,
    nodesep: direction === "LR" ? 150 : 100,
    ranksep: direction === "LR" ? 200 : 150,
    marginx: 50,
    marginy: 50,
  });

  // Debug logging
  console.log("Dagre layout direction:", direction);

  nodes.forEach((node) => {
    dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  const newNodes = nodes.map((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    const newNode = {
      ...node,
      targetPosition: direction === "TB" ? "top" : "left",
      sourcePosition: direction === "TB" ? "bottom" : "right",
      position: {
        x: nodeWithPosition.x - nodeWidth / 2,
        y: nodeWithPosition.y - nodeHeight / 2,
      },
    } as Node;

    return newNode;
  });

  return { nodes: newNodes, edges };
};
