import { useMemo, useCallback, useEffect, useRef } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  useReactFlow,
  ReactFlowProvider,
  type NodeMouseHandler,
  type NodeTypes,
  BackgroundVariant,
} from "@xyflow/react";
import type { Node, Edge } from "../../api/types";
import type { Theme } from "../../hooks/useTheme";
import { buildDirectoryTree } from "./tree-utils";
import { deriveVisibleElements } from "./mindmap-utils";
import { layoutNodes } from "./mindmap-layout";
import { MindMapNode } from "./MindMapNode";

// ─── Custom node types (must be stable reference) ───────────────────

const nodeTypes: NodeTypes = {
  mindmap: MindMapNode,
};

// ─── Props ──────────────────────────────────────────────────────────

interface MindMapExplorerProps {
  nodes: Node[];
  edges: Edge[];
  expandedIds: Set<string>;
  selectedNodeId: string | null;
  onToggle: (id: string) => void;
  onSelect: (nodeId: string) => void;
  onDeselect: () => void;
  theme: Theme;
}

// ─── Inner component (needs ReactFlowProvider above) ────────────────

function MindMapInner({
  nodes: graphNodes,
  edges: graphEdges,
  expandedIds,
  selectedNodeId,
  onToggle,
  onSelect,
  onDeselect,
  theme,
}: MindMapExplorerProps) {
  const { fitView } = useReactFlow();
  const prevNodeCountRef = useRef(0);

  // Build the directory tree from flat nodes
  const tree = useMemo(() => buildDirectoryTree(graphNodes), [graphNodes]);

  // Derive visible nodes and edges based on expanded state
  const { nodes: visibleNodes, edges: visibleEdges } = useMemo(
    () => deriveVisibleElements(tree, graphNodes, graphEdges, expandedIds, selectedNodeId),
    [tree, graphNodes, graphEdges, expandedIds, selectedNodeId]
  );

  // Apply dagre layout to visible nodes
  const layoutedNodes = useMemo(
    () => layoutNodes(visibleNodes, visibleEdges),
    [visibleNodes, visibleEdges]
  );

  // Fit view when visible node count changes (expand/collapse)
  useEffect(() => {
    if (layoutedNodes.length !== prevNodeCountRef.current) {
      prevNodeCountRef.current = layoutedNodes.length;
      // Small delay to let React Flow render the new nodes first
      const timer = setTimeout(() => {
        fitView({ duration: 400, padding: 0.15 });
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [layoutedNodes.length, fitView]);

  // Handle node clicks — toggle expand and/or select
  const onNodeClick: NodeMouseHandler = useCallback(
    (_event, rfNode) => {
      const data = rfNode.data as Record<string, unknown>;
      const nodeType = data.nodeType as string;
      const isExpandable = data.isExpandable as boolean;
      const graphNodeId = data.graphNodeId as string | undefined;

      if (nodeType === "directory") {
        // Directories: toggle expand only
        onToggle(rfNode.id);
      } else if (isExpandable) {
        // Files/classes with children: toggle expand AND select
        onToggle(rfNode.id);
        if (graphNodeId) onSelect(graphNodeId);
      } else if (graphNodeId) {
        // Leaf entities: select only
        onSelect(graphNodeId);
      }
    },
    [onToggle, onSelect]
  );

  // Click on canvas background: deselect
  const onPaneClick = useCallback(() => {
    onDeselect();
  }, [onDeselect]);

  return (
    <ReactFlow
      nodes={layoutedNodes}
      edges={visibleEdges}
      nodeTypes={nodeTypes}
      onNodeClick={onNodeClick}
      onPaneClick={onPaneClick}
      fitView
      fitViewOptions={{ padding: 0.15 }}
      minZoom={0.1}
      maxZoom={2}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      proOptions={{ hideAttribution: true }}
      className="mindmap-flow"
    >
      <Background
        variant={BackgroundVariant.Dots}
        gap={20}
        size={0.8}
        color={theme === "dark" ? "#1f1f23" : "#d1d5db"}
      />
      <Controls
        showInteractive={false}
        className="mindmap-controls"
      />
    </ReactFlow>
  );
}

// ─── Exported wrapper with ReactFlowProvider ────────────────────────

export function MindMapExplorer(props: MindMapExplorerProps) {
  return (
    <ReactFlowProvider>
      <MindMapInner {...props} />
    </ReactFlowProvider>
  );
}
