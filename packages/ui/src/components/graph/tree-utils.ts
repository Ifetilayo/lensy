import type { Node } from "../../api/types";

// ─── Colors ─────────────────────────────────────────────────────────
export const NODE_COLORS: Record<string, string> = {
  function: "#3b82f6",
  class: "#10b981",
  method: "#a855f7",
  file: "#71717a",
  variable: "#f59e0b",
  component: "#06b6d4",
  directory: "#71717a",
};

// ─── Types ──────────────────────────────────────────────────────────
export interface DirTreeNode {
  kind: "directory";
  name: string;
  path: string; // full relative path, e.g. "packages/graph/src"
  children: TreeItem[];
}

export interface FileTreeNode {
  kind: "file";
  node: Node; // the real graph node
  children: Node[]; // direct entity children (functions, classes, etc.)
}

export type TreeItem = DirTreeNode | FileTreeNode;

// ─── Build directory tree from flat file paths ──────────────────────
/**
 * Takes all nodes from the graph, groups file nodes into a nested directory
 * tree, and attaches entity children to each file.
 *
 * Virtual directory nodes are created for each path segment.
 * Entity children are resolved via parentId linkage.
 */
export function buildDirectoryTree(allNodes: Node[]): DirTreeNode[] {
  const fileNodes = allNodes.filter((n) => n.type === "file");
  const entityNodes = allNodes.filter((n) => n.type !== "file");

  // Build a parentId → children map for quick lookup
  const childrenByParent = new Map<string, Node[]>();
  for (const entity of entityNodes) {
    if (entity.parentId) {
      const siblings = childrenByParent.get(entity.parentId) ?? [];
      siblings.push(entity);
      childrenByParent.set(entity.parentId, siblings);
    }
  }

  // Root of the virtual tree
  const root: DirTreeNode = {
    kind: "directory",
    name: "",
    path: "",
    children: [],
  };

  for (const fileNode of fileNodes) {
    const parts = fileNode.filePath.split("/");
    const fileName = parts.pop()!;
    let current = root;

    // Walk/create directory nodes for each path segment
    for (let i = 0; i < parts.length; i++) {
      const segment = parts[i];
      const dirPath = parts.slice(0, i + 1).join("/");

      let dirChild = current.children.find(
        (c): c is DirTreeNode => c.kind === "directory" && c.path === dirPath
      );

      if (!dirChild) {
        dirChild = {
          kind: "directory",
          name: segment,
          path: dirPath,
          children: [],
        };
        current.children.push(dirChild);
      }

      current = dirChild;
    }

    // Add the file node with its entity children
    const directChildren = childrenByParent.get(fileNode.id) ?? [];
    // Sort entity children: classes first, then functions, then others
    directChildren.sort((a, b) => {
      const order = { class: 0, component: 1, function: 2, variable: 3, method: 4, file: 5 };
      const aOrder = order[a.type as keyof typeof order] ?? 3;
      const bOrder = order[b.type as keyof typeof order] ?? 3;
      if (aOrder !== bOrder) return aOrder - bOrder;
      return a.name.localeCompare(b.name);
    });

    current.children.push({
      kind: "file",
      node: fileNode,
      children: directChildren,
    });
  }

  // Sort children at each level: directories first (alphabetical), then files (alphabetical)
  sortTree(root);

  return root.children as DirTreeNode[];
}

function sortTree(dir: DirTreeNode): void {
  dir.children.sort((a, b) => {
    // Directories before files
    if (a.kind !== b.kind) return a.kind === "directory" ? -1 : 1;
    const nameA = a.kind === "directory" ? a.name : a.node.name;
    const nameB = b.kind === "directory" ? b.name : b.node.name;
    return nameA.localeCompare(nameB);
  });

  // Recurse into subdirectories
  for (const child of dir.children) {
    if (child.kind === "directory") {
      sortTree(child);
    }
  }
}

// ─── Entity helpers ─────────────────────────────────────────────────

/** Get direct children of a class/component (i.e. its methods) */
export function getMethodChildren(parentId: string, allNodes: Node[]): Node[] {
  return allNodes
    .filter((n) => n.parentId === parentId && n.type === "method")
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Check if a node has child entities (used for expand chevron) */
export function hasEntityChildren(nodeId: string, allNodes: Node[]): boolean {
  return allNodes.some((n) => n.parentId === nodeId);
}

// ─── ID helpers ─────────────────────────────────────────────────────
/** Generate a stable ID for directory nodes (used in expandedIds set) */
export function dirId(path: string): string {
  return `dir:${path}`;
}
