import type Database from "better-sqlite3";
import type { Edge } from "@terrain/graph";

export class EdgeRepository {
  private insertStmt: Database.Statement;
  private getAllStmt: Database.Statement;
  private getForNodeStmt: Database.Statement;

  constructor(private db: Database.Database) {
    this.insertStmt = db.prepare(`
      INSERT OR REPLACE INTO edges (source, target, snapshot_id, type, metadata)
      VALUES (?, ?, ?, ?, ?)
    `);

    this.getAllStmt = db.prepare(`
      SELECT * FROM edges WHERE snapshot_id = ?
    `);

    this.getForNodeStmt = db.prepare(`
      SELECT * FROM edges WHERE snapshot_id = ? AND (source = ? OR target = ?)
    `);
  }

  insertMany(edges: Edge[], snapshotId: string): void {
    const tx = this.db.transaction((items: Edge[]) => {
      for (const edge of items) {
        this.insertStmt.run(
          edge.source,
          edge.target,
          snapshotId,
          edge.type,
          edge.metadata ? JSON.stringify(edge.metadata) : null
        );
      }
    });
    tx(edges);
  }

  getAll(snapshotId: string): Edge[] {
    const rows = this.getAllStmt.all(snapshotId) as EdgeRow[];
    return rows.map(mapRow);
  }

  getForNode(nodeId: string, snapshotId: string): Edge[] {
    const rows = this.getForNodeStmt.all(snapshotId, nodeId, nodeId) as EdgeRow[];
    return rows.map(mapRow);
  }
}

interface EdgeRow {
  source: string;
  target: string;
  snapshot_id: string;
  type: string;
  metadata: string | null;
}

function mapRow(row: EdgeRow): Edge {
  let metadata: Record<string, string> | undefined;
  if (row.metadata) {
    try {
      metadata = JSON.parse(row.metadata);
    } catch {
      metadata = undefined;
    }
  }
  return {
    source: row.source,
    target: row.target,
    type: row.type as Edge["type"],
    metadata,
  };
}
