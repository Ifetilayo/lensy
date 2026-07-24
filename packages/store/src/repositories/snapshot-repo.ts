import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import type { Snapshot } from "@terrain/graph";

export class SnapshotRepository {
  private insertStmt: Database.Statement;
  private getLatestStmt: Database.Statement;
  private getByIdStmt: Database.Statement;

  constructor(private db: Database.Database) {
    this.insertStmt = db.prepare(`
      INSERT INTO snapshots (id, created_at, project_root, project_name, file_count, node_count, edge_count)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    this.getLatestStmt = db.prepare(`
      SELECT * FROM snapshots ORDER BY created_at DESC LIMIT 1
    `);

    this.getByIdStmt = db.prepare(`
      SELECT * FROM snapshots WHERE id = ?
    `);
  }

  create(meta: {
    projectRoot: string;
    projectName: string;
    fileCount: number;
    nodeCount: number;
    edgeCount: number;
  }): Snapshot {
    const id = randomUUID();
    const createdAt = new Date().toISOString();

    this.insertStmt.run(
      id,
      createdAt,
      meta.projectRoot,
      meta.projectName,
      meta.fileCount,
      meta.nodeCount,
      meta.edgeCount
    );

    return {
      id,
      createdAt,
      projectRoot: meta.projectRoot,
      projectName: meta.projectName,
      fileCount: meta.fileCount,
      nodeCount: meta.nodeCount,
      edgeCount: meta.edgeCount,
    };
  }

  getLatest(): Snapshot | undefined {
    const row = this.getLatestStmt.get() as SnapshotRow | undefined;
    if (!row) return undefined;
    return mapRow(row);
  }

  getById(id: string): Snapshot | undefined {
    const row = this.getByIdStmt.get(id) as SnapshotRow | undefined;
    if (!row) return undefined;
    return mapRow(row);
  }
}

interface SnapshotRow {
  id: string;
  created_at: string;
  project_root: string;
  project_name: string;
  file_count: number;
  node_count: number;
  edge_count: number;
}

function mapRow(row: SnapshotRow): Snapshot {
  return {
    id: row.id,
    createdAt: row.created_at,
    projectRoot: row.project_root,
    projectName: row.project_name,
    fileCount: row.file_count,
    nodeCount: row.node_count,
    edgeCount: row.edge_count,
  };
}
