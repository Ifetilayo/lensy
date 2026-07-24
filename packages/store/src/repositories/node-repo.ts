import type Database from "better-sqlite3";
import type { Node } from "@terrain/graph";

export class NodeRepository {
  private insertStmt: Database.Statement;
  private getAllStmt: Database.Statement;
  private getByIdStmt: Database.Statement;
  private searchStmt: Database.Statement;
  private updateAiExplanationStmt: Database.Statement | null = null;

  constructor(private db: Database.Database) {
    this.insertStmt = db.prepare(`
      INSERT OR REPLACE INTO nodes (id, snapshot_id, type, name, file_path, start_line, end_line, parent_id, signature, tags, content_hash, documentation, ai_explanation)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    this.getAllStmt = db.prepare(`
      SELECT * FROM nodes WHERE snapshot_id = ?
    `);

    this.getByIdStmt = db.prepare(`
      SELECT * FROM nodes WHERE id = ? AND snapshot_id = ?
    `);

    this.searchStmt = db.prepare(`
      SELECT * FROM nodes WHERE snapshot_id = ? AND (name LIKE ? OR file_path LIKE ?)
    `);

    // Only prepare write statements if db is not read-only
    if (!db.readonly) {
      this.updateAiExplanationStmt = db.prepare(`
        UPDATE nodes SET ai_explanation = ? WHERE id = ? AND snapshot_id = ?
      `);
    }
  }

  insertMany(nodes: Node[], snapshotId: string): void {
    const tx = this.db.transaction((items: Node[]) => {
      for (const node of items) {
        this.insertStmt.run(
          node.id,
          snapshotId,
          node.type,
          node.name,
          node.filePath,
          node.startLine,
          node.endLine,
          node.parentId ?? null,
          node.signature ?? null,
          JSON.stringify(node.tags),
          node.contentHash ?? null,
          node.documentation ? JSON.stringify(node.documentation) : null,
          node.aiExplanation ?? null
        );
      }
    });
    tx(nodes);
  }

  getAll(snapshotId: string): Node[] {
    const rows = this.getAllStmt.all(snapshotId) as NodeRow[];
    return rows.map(mapRow);
  }

  getById(id: string, snapshotId: string): Node | undefined {
    const row = this.getByIdStmt.get(id, snapshotId) as NodeRow | undefined;
    if (!row) return undefined;
    return mapRow(row);
  }

  search(snapshotId: string, query: string): Node[] {
    const pattern = `%${query}%`;
    const rows = this.searchStmt.all(snapshotId, pattern, pattern) as NodeRow[];
    return rows.map(mapRow);
  }

  updateAiExplanation(nodeId: string, snapshotId: string, explanation: string): void {
    if (!this.updateAiExplanationStmt) {
      throw new Error("Cannot update AI explanation: database is read-only");
    }
    this.updateAiExplanationStmt.run(explanation, nodeId, snapshotId);
  }

  countAiExplanations(snapshotId: string): number {
    const row = this.db.prepare(
      `SELECT COUNT(*) as count FROM nodes WHERE ai_explanation IS NOT NULL AND snapshot_id = ?`
    ).get(snapshotId) as { count: number } | undefined;
    return row?.count ?? 0;
  }
}

interface NodeRow {
  id: string;
  snapshot_id: string;
  type: string;
  name: string;
  file_path: string;
  start_line: number;
  end_line: number;
  parent_id: string | null;
  signature: string | null;
  tags: string;
  content_hash: string | null;
  documentation: string | null;
  ai_explanation: string | null;
}

function safeJsonParse<T>(json: string | null, fallback: T): T {
  if (!json) return fallback;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

function mapRow(row: NodeRow): Node {
  return {
    id: row.id,
    type: row.type as Node["type"],
    name: row.name,
    filePath: row.file_path,
    startLine: row.start_line,
    endLine: row.end_line,
    parentId: row.parent_id ?? undefined,
    signature: row.signature ?? undefined,
    tags: safeJsonParse(row.tags, []),
    contentHash: row.content_hash ?? undefined,
    documentation: safeJsonParse(row.documentation, undefined),
    aiExplanation: row.ai_explanation ?? undefined,
  };
}
