export type NodeType =
  | "file"
  | "function"
  | "class"
  | "method"
  | "variable"
  | "component";

export type EdgeType = "contains" | "imports" | "extends" | "calls";

export interface DocParam {
  name: string;
  type?: string;
  description?: string;
  optional?: boolean;
}

export interface Documentation {
  summary?: string;
  params?: DocParam[];
  returns?: string;
  throws?: string[];
  deprecated?: string;
  examples?: string[];
  see?: string[];
  inlineComments?: string[];
  raw?: string;
}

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
  documentation?: Documentation;
  aiExplanation?: string;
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
  aiExplanationCount?: number;
}

export interface DocumentResponse {
  dirPath: string;
  fileName: string;
  title?: string;
  headings: { level: number; text: string; line: number }[];
  content: string;
  snapshotId: string;
}

export interface SearchResponse {
  results: Node[];
}
