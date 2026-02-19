import type {
  GraphResponse,
  NodeResponse,
  SourceResponse,
  StatsResponse,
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
