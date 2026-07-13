import dagre from "@dagrejs/dagre";
import type { Node as RFNode, Edge as RFEdge } from "@xyflow/react";
import type { MindMapNodeData } from "./mindmap-utils";

// ─── Node dimensions ────────────────────────────────────────────────

const NODE_WIDTH = 180;
const NODE_HEIGHT_DEFAULT = 40;
const NODE_HEIGHT_WITH_SUBTITLE = 56;

// ─── Layout engine ──────────────────────────────────────────────────

/**
 * Uses dagre to compute node positions for a left-to-right hierarchical layout.
 *
 * Dagre positions nodes at their center. React Flow positions at top-left.
 * So we adjust: position.x = dagre.x - width/2, position.y = dagre.y - height/2.
 *
 * Only structural edges (parent→child) influence the layout.
 * Import/extends edges are rendered as overlays and don't affect positions.
 *
 * Nodes with subtitles get taller height (56px vs 40px).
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

  // Add nodes with dimensions — variable height based on subtitle
  const nodeHeights = new Map<string, number>();
  for (const node of nodes) {
    const data = node.data as unknown as MindMapNodeData;
    const height = data.subtitle ? NODE_HEIGHT_WITH_SUBTITLE : NODE_HEIGHT_DEFAULT;
    nodeHeights.set(node.id, height);

    g.setNode(node.id, {
      width: NODE_WIDTH,
      height,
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

    const height = nodeHeights.get(node.id) ?? NODE_HEIGHT_DEFAULT;

    return {
      ...node,
      position: {
        x: dagreNode.x - NODE_WIDTH / 2,
        y: dagreNode.y - height / 2,
      },
    };
  });
}
