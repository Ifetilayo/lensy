import dagre from "@dagrejs/dagre";
import type { Node as RFNode, Edge as RFEdge } from "@xyflow/react";
import type { MindMapNodeData } from "./mindmap-utils";

// ─── Node dimensions ────────────────────────────────────────────────

const NODE_WIDTH = 180;
const NODE_HEIGHT = 40;

// ─── Layout engine ──────────────────────────────────────────────────

/**
 * Uses dagre to compute node positions for a left-to-right hierarchical layout.
 *
 * Dagre positions nodes at their center. React Flow positions at top-left.
 * So we adjust: position.x = dagre.x - width/2, position.y = dagre.y - height/2.
 *
 * Only structural edges (parent→child) influence the layout.
 * Import/extends edges are rendered as overlays and don't affect positions.
 */
export function layoutNodes(
  nodes: RFNode<MindMapNodeData>[],
  edges: RFEdge[]
): RFNode<MindMapNodeData>[] {
  if (nodes.length === 0) return [];

  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));

  g.setGraph({
    rankdir: "LR",
    nodesep: 30,
    ranksep: 100,
    marginx: 40,
    marginy: 40,
  });

  // Add nodes with dimensions
  for (const node of nodes) {
    g.setNode(node.id, {
      width: NODE_WIDTH,
      height: NODE_HEIGHT,
    });
  }

  // Add only structural edges for layout (not import/extends edges)
  for (const edge of edges) {
    if (edge.id.startsWith("struct-")) {
      g.setEdge(edge.source, edge.target);
    }
  }

  dagre.layout(g);

  // Map dagre positions back to React Flow nodes
  return nodes.map((node) => {
    const dagreNode = g.node(node.id);
    if (!dagreNode) return node;

    return {
      ...node,
      position: {
        x: dagreNode.x - NODE_WIDTH / 2,
        y: dagreNode.y - NODE_HEIGHT / 2,
      },
    };
  });
}
