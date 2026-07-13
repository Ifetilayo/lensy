import type { Node as RFNode, Edge as RFEdge } from "@xyflow/react";
import type { Node, Edge } from "../../api/types";
import {
  buildDirectoryTree,
  getMethodChildren,
  dirId,
  type DirTreeNode,
  type FileTreeNode,
  type TreeItem,
} from "./tree-utils";

// ─── Types ──────────────────────────────────────────────────────────

export interface MindMapNodeData {
  label: string;
  nodeType: string; // "directory" | "file" | "function" | "class" | "method" | "variable" | "component"
  isExpanded: boolean;
  isExpandable: boolean;
  isSelected: boolean;
  graphNodeId?: string; // undefined for directory virtual nodes
  subtitle?: string; // first line of documentation summary
  [key: string]: unknown;
}

// ─── Children map for recursive collapse ────────────────────────────

/**
 * Builds a map from each expandable node ID → its direct child IDs.
 * Used for recursive collapse: when a user collapses a directory,
 * all its descendants should also collapse.
 */
export function buildChildrenMap(
  tree: DirTreeNode[],
  allNodes: Node[]
): Map<string, string[]> {
  const map = new Map<string, string[]>();

  function walkDir(dir: DirTreeNode) {
    const id = dirId(dir.path);
    const childIds: string[] = [];

    for (const child of dir.children) {
      if (child.kind === "directory") {
        const childId = dirId(child.path);
        childIds.push(childId);
        walkDir(child);
      } else {
        childIds.push(child.node.id);
        // File may have entity children
        walkFile(child);
      }
    }

    map.set(id, childIds);
  }

  function walkFile(file: FileTreeNode) {
    const childIds: string[] = [];
    for (const entity of file.children) {
      childIds.push(entity.id);
      // Entity (class) may have method children
      const methods = allNodes.filter(
        (n) => n.parentId === entity.id && n.type === "method"
      );
      if (methods.length > 0) {
        map.set(
          entity.id,
          methods.map((m) => m.id)
        );
      }
    }
    if (childIds.length > 0) {
      map.set(file.node.id, childIds);
    }
  }

  for (const dir of tree) {
    walkDir(dir);
  }

  return map;
}

/**
 * Removes a node and all its descendants from the expanded set.
 * Returns a new Set (immutable update).
 */
export function collapseWithDescendants(
  id: string,
  expandedIds: Set<string>,
  childrenMap: Map<string, string[]>
): Set<string> {
  const next = new Set(expandedIds);
  next.delete(id);

  // BFS to find all descendants
  const queue = childrenMap.get(id) ?? [];
  const visited = new Set<string>();
  for (let i = 0; i < queue.length; i++) {
    const childId = queue[i];
    if (visited.has(childId)) continue;
    visited.add(childId);
    next.delete(childId);
    const grandchildren = childrenMap.get(childId);
    if (grandchildren) {
      queue.push(...grandchildren);
    }
  }

  return next;
}

// ─── Derive visible elements ────────────────────────────────────────

/**
 * Core function: given the full graph data and which nodes are expanded,
 * produce the set of React Flow nodes and edges that should be rendered.
 *
 * Rules:
 * - Top-level directory nodes are always visible
 * - Children of a node are visible only if that node is in expandedIds
 * - Structural edges connect each visible child to its parent
 * - Import/extends edges appear only when both endpoints are visible
 */
export function deriveVisibleElements(
  tree: DirTreeNode[],
  allNodes: Node[],
  edges: Edge[],
  expandedIds: Set<string>,
  selectedNodeId: string | null
): { nodes: RFNode<MindMapNodeData>[]; edges: RFEdge[] } {
  const rfNodes: RFNode<MindMapNodeData>[] = [];
  const rfEdges: RFEdge[] = [];
  const visibleNodeIds = new Set<string>(); // track for import edge filtering

  // Walk top-level items (always visible)
  for (const item of tree) {
    walkItem(item, null, 0);
  }

  // Add import/extends edges where both endpoints are visible
  for (const edge of edges) {
    if (edge.type === "contains") continue; // structural hierarchy handled above
    if (visibleNodeIds.has(edge.source) && visibleNodeIds.has(edge.target)) {
      rfEdges.push({
        id: `edge-${edge.type}-${edge.source}-${edge.target}`,
        source: edge.source,
        target: edge.target,
        type: "bezier",
        animated: edge.type === "imports",
        style: {
          stroke: edge.type === "extends" ? "#059669" : "#6b7280",
          strokeWidth: 1.5,
          strokeDasharray: edge.type === "imports" ? "6 4" : undefined,
          opacity: 0.75,
        },
        markerEnd: {
          type: "arrowclosed" as const,
          width: 12,
          height: 12,
          color: edge.type === "extends" ? "#059669" : "#6b7280",
        },
        data: { edgeType: edge.type },
      });
    }
  }

  return { nodes: rfNodes, edges: rfEdges };

  // ── Helpers ──

  function getSubtitle(node: Node): string | undefined {
    const summary = node.documentation?.summary;
    if (!summary) return undefined;
    return summary.length > 40 ? summary.slice(0, 40) + "..." : summary;
  }

  function walkItem(item: TreeItem, parentRFId: string | null, _depth: number) {
    if (item.kind === "directory") {
      walkDirectory(item, parentRFId, _depth);
    } else {
      walkFileNode(item, parentRFId, _depth);
    }
  }

  function walkDirectory(dir: DirTreeNode, parentRFId: string | null, _depth: number) {
    const id = dirId(dir.path);
    const isExpanded = expandedIds.has(id);

    rfNodes.push({
      id,
      type: "mindmap",
      position: { x: 0, y: 0 }, // layout will set this
      data: {
        label: dir.name + "/",
        nodeType: "directory",
        isExpanded,
        isExpandable: dir.children.length > 0,
        isSelected: false,
      },
    });
    visibleNodeIds.add(id);

    // Structural edge from parent
    if (parentRFId) {
      rfEdges.push({
        id: `struct-${parentRFId}-${id}`,
        source: parentRFId,
        target: id,
        type: "bezier",
        style: { stroke: "#6b7280", strokeWidth: 1.5, opacity: 0.7 },
      });
    }

    // If expanded, walk children
    if (isExpanded) {
      for (const child of dir.children) {
        walkItem(child, id, _depth + 1);
      }
    }
  }

  function walkFileNode(file: FileTreeNode, parentRFId: string | null, _depth: number) {
    const id = file.node.id;
    const isExpandable = file.children.length > 0;
    const isExpanded = expandedIds.has(id);

    rfNodes.push({
      id,
      type: "mindmap",
      position: { x: 0, y: 0 },
      data: {
        label: file.node.name,
        nodeType: "file",
        isExpanded,
        isExpandable,
        isSelected: selectedNodeId === id,
        graphNodeId: id,
      },
    });
    visibleNodeIds.add(id);

    if (parentRFId) {
      rfEdges.push({
        id: `struct-${parentRFId}-${id}`,
        source: parentRFId,
        target: id,
        type: "bezier",
        style: { stroke: "#6b7280", strokeWidth: 1.5, opacity: 0.7 },
      });
    }

    // If expanded, show entity children
    if (isExpanded) {
      for (const entity of file.children) {
        walkEntity(entity, id, _depth + 1);
      }
    }
  }

  function walkEntity(entity: Node, parentRFId: string, _depth: number) {
    const id = entity.id;
    const methods = getMethodChildren(entity.id, allNodes);
    const isExpandable = methods.length > 0;
    const isExpanded = expandedIds.has(id);
    const subtitle = getSubtitle(entity);

    rfNodes.push({
      id,
      type: "mindmap",
      position: { x: 0, y: 0 },
      data: {
        label: entity.name,
        nodeType: entity.type,
        isExpanded,
        isExpandable,
        isSelected: selectedNodeId === id,
        graphNodeId: id,
        subtitle,
      },
    });
    visibleNodeIds.add(id);

    rfEdges.push({
      id: `struct-${parentRFId}-${id}`,
      source: parentRFId,
      target: id,
      type: "bezier",
      style: { stroke: "#6b7280", strokeWidth: 1.5, opacity: 0.7 },
    });

    // If class is expanded, show methods
    if (isExpanded && methods.length > 0) {
      for (const method of methods) {
        const methodSubtitle = getSubtitle(method);
        rfNodes.push({
          id: method.id,
          type: "mindmap",
          position: { x: 0, y: 0 },
          data: {
            label: `.${method.name}`,
            nodeType: "method",
            isExpanded: false,
            isExpandable: false,
            isSelected: selectedNodeId === method.id,
            graphNodeId: method.id,
            subtitle: methodSubtitle,
          },
        });
        visibleNodeIds.add(method.id);

        rfEdges.push({
          id: `struct-${id}-${method.id}`,
          source: id,
          target: method.id,
          type: "bezier",
          style: { stroke: "#6b7280", strokeWidth: 1.5, opacity: 0.7 },
        });
      }
    }
  }
}
