/** SQL schema for the Terrain store. */

export const SCHEMA_VERSION = 3;

export const SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS snapshots (
    id TEXT PRIMARY KEY,
    created_at TEXT NOT NULL,
    project_root TEXT NOT NULL,
    project_name TEXT NOT NULL,
    file_count INTEGER NOT NULL DEFAULT 0,
    node_count INTEGER NOT NULL DEFAULT 0,
    edge_count INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS nodes (
    id TEXT NOT NULL,
    snapshot_id TEXT NOT NULL,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    start_line INTEGER NOT NULL,
    end_line INTEGER NOT NULL,
    parent_id TEXT,
    signature TEXT,
    tags TEXT NOT NULL DEFAULT '[]',
    content_hash TEXT,
    documentation TEXT,
    ai_explanation TEXT,
    PRIMARY KEY (id, snapshot_id),
    FOREIGN KEY (snapshot_id) REFERENCES snapshots(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS edges (
    source TEXT NOT NULL,
    target TEXT NOT NULL,
    snapshot_id TEXT NOT NULL,
    type TEXT NOT NULL,
    metadata TEXT,
    PRIMARY KEY (source, target, type, snapshot_id),
    FOREIGN KEY (snapshot_id) REFERENCES snapshots(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS documents (
    dir_path TEXT NOT NULL,
    file_name TEXT NOT NULL,
    title TEXT,
    headings TEXT,
    content TEXT NOT NULL,
    snapshot_id TEXT NOT NULL,
    PRIMARY KEY (dir_path, file_name, snapshot_id),
    FOREIGN KEY (snapshot_id) REFERENCES snapshots(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS llm_cache (
    content_hash TEXT NOT NULL,
    prompt_type TEXT NOT NULL,
    provider TEXT NOT NULL,
    model TEXT NOT NULL,
    prompt_version TEXT NOT NULL,
    prompt_hash TEXT,
    response TEXT NOT NULL,
    created_at TEXT NOT NULL,
    PRIMARY KEY (content_hash, prompt_type, provider, model, prompt_version)
  );

  CREATE INDEX IF NOT EXISTS idx_nodes_snapshot ON nodes(snapshot_id);
  CREATE INDEX IF NOT EXISTS idx_nodes_type ON nodes(snapshot_id, type);
  CREATE INDEX IF NOT EXISTS idx_nodes_file ON nodes(snapshot_id, file_path);
  CREATE INDEX IF NOT EXISTS idx_nodes_name ON nodes(snapshot_id, name);
  CREATE INDEX IF NOT EXISTS idx_nodes_ai ON nodes(snapshot_id, ai_explanation);
  CREATE INDEX IF NOT EXISTS idx_edges_snapshot ON edges(snapshot_id);
  CREATE INDEX IF NOT EXISTS idx_edges_source ON edges(snapshot_id, source);
  CREATE INDEX IF NOT EXISTS idx_edges_target ON edges(snapshot_id, target);
  CREATE INDEX IF NOT EXISTS idx_documents_snapshot ON documents(snapshot_id);
`;
