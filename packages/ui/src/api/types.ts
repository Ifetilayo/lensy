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
  parentId?: string;
  signature?: string;
  tags: string[];
  contentHash?: string;
}

export interface Edge {
  source: string;
  target: string;
  type: EdgeType;
  metadata?: Record<string, string>;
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

export interface GraphResponse {
  nodes: Node[];
  edges: Edge[];
  snapshot: Snapshot;
}

export interface NodeResponse {
  node: Node;
  edges: Edge[];
}

export interface SourceResponse {
  file: string;
  startLine: number;
  endLine: number;
  totalLines: number;
  source: string;
}

export interface StatsResponse {
  snapshot: {
    id: string;
    createdAt: string;
    projectName: string;
  };
  nodeCount: number;
  edgeCount: number;
  fileCount: number;
  nodesByType: Record<string, number>;
}
