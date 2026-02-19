/** Canonical types shared across all Lensy packages. */

export type NodeType =
  | "file"
  | "function"
  | "class"
  | "method"
  | "variable"
  | "component";

export type EdgeType = "contains" | "imports" | "extends" | "calls";

export interface Node {
  id: string;
  type: NodeType;
  name: string;
  filePath: string;
  startLine: number;
  endLine: number;
  /** Parent node ID for UI compound grouping (file for entities, class for methods) */
  parentId?: string;
  /** Function/method signature, e.g. "(a: string, b: number) => boolean" */
  signature?: string;
  /** Tags for quick filtering: async, exported, generator, default, etc. */
  tags: string[];
  /** SHA-256 hash of the source code for change detection */
  contentHash?: string;
}

export interface Edge {
  source: string;
  target: string;
  type: EdgeType;
  /** Additional context, e.g. imported names */
  metadata?: Record<string, string>;
}

export interface CodeGraph {
  nodes: Node[];
  edges: Edge[];
  metadata: ProjectMetadata;
}

export interface ProjectMetadata {
  projectRoot: string;
  projectName: string;
  scannedAt: string;
  fileCount: number;
  totalLines: number;
}

export interface Snapshot {
  id: string;
  createdAt: string;
  projectRoot: string;
  projectName: string;
  fileCount: number;
  nodeCount: number;
  edgeCount: number;
}
