import type {
  GraphResponse,
  NodeResponse,
  SourceResponse,
  StatsResponse,
  DocumentResponse,
  SearchResponse,
} from "./types";

const BASE = "/api";

export async function fetchGraph(): Promise<GraphResponse> {
  const res = await fetch(`${BASE}/graph`);
  if (!res.ok) throw new Error(`Failed to fetch graph: ${res.statusText}`);
  return res.json();
}

export async function fetchNode(id: string): Promise<NodeResponse> {
  const res = await fetch(`${BASE}/nodes/${encodeURIComponent(id)}`);
  if (!res.ok) throw new Error(`Failed to fetch node: ${res.statusText}`);
  return res.json();
}

export async function fetchSource(
  file: string,
  start?: number,
  end?: number
): Promise<SourceResponse> {
  const params = new URLSearchParams({ file });
  if (start !== undefined) params.set("start", String(start));
  if (end !== undefined) params.set("end", String(end));

  const res = await fetch(`${BASE}/source?${params}`);
  if (!res.ok) throw new Error(`Failed to fetch source: ${res.statusText}`);
  return res.json();
}

export async function fetchStats(): Promise<StatsResponse> {
  const res = await fetch(`${BASE}/stats`);
  if (!res.ok) throw new Error(`Failed to fetch stats: ${res.statusText}`);
  return res.json();
}

export async function fetchDocs(dirPath?: string): Promise<DocumentResponse[]> {
  const params = new URLSearchParams();
  if (dirPath !== undefined) params.set("dir", dirPath);

  const url = params.toString() ? `${BASE}/docs?${params}` : `${BASE}/docs`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch docs: ${res.statusText}`);
  return res.json();
}

export async function searchNodes(
  query: string,
  type?: string
): Promise<SearchResponse> {
  const params = new URLSearchParams({ q: query });
  if (type) params.set("type", type);

  const res = await fetch(`${BASE}/search?${params}`);
  if (!res.ok) throw new Error(`Failed to search: ${res.statusText}`);
  return res.json();
}

export interface AiExplanationResponse {
  explanation: string;
  cached: boolean;
}

export async function generateExplanation(
  nodeId: string
): Promise<AiExplanationResponse> {
  const res = await fetch(`${BASE}/ai/explain`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ nodeId }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(data.error ?? `Failed to generate explanation: ${res.statusText}`);
  }
  return res.json();
}
