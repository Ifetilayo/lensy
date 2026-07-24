import path from "node:path";
import type Database from "better-sqlite3";
import type { RawDocument } from "@terrain/graph";

export interface StoredDocument {
  dirPath: string;
  fileName: string;
  title?: string;
  headings: { level: number; text: string; line: number }[];
  content: string;
  snapshotId: string;
}

export class DocumentRepository {
  private insertStmt: Database.Statement;
  private getByDirStmt: Database.Statement;
  private getAllStmt: Database.Statement;

  constructor(private db: Database.Database) {
    this.insertStmt = db.prepare(`
      INSERT OR REPLACE INTO documents (dir_path, file_name, title, headings, content, snapshot_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    this.getByDirStmt = db.prepare(`
      SELECT * FROM documents WHERE snapshot_id = ? AND dir_path = ?
    `);

    this.getAllStmt = db.prepare(`
      SELECT * FROM documents WHERE snapshot_id = ?
    `);
  }

  insertMany(documents: RawDocument[], snapshotId: string): void {
    const tx = this.db.transaction((items: RawDocument[]) => {
      for (const doc of items) {
        const dirPath = path.dirname(doc.relativePath);
        const fileName = path.basename(doc.relativePath);

        this.insertStmt.run(
          dirPath === "." ? "" : dirPath,
          fileName,
          doc.title ?? null,
          JSON.stringify(doc.headings),
          doc.content,
          snapshotId
        );
      }
    });
    tx(documents);
  }

  getByDir(snapshotId: string, dirPath: string): StoredDocument[] {
    const rows = this.getByDirStmt.all(snapshotId, dirPath) as DocumentRow[];
    return rows.map(mapRow);
  }

  getAll(snapshotId: string): StoredDocument[] {
    const rows = this.getAllStmt.all(snapshotId) as DocumentRow[];
    return rows.map(mapRow);
  }
}

interface DocumentRow {
  dir_path: string;
  file_name: string;
  title: string | null;
  headings: string;
  content: string;
  snapshot_id: string;
}

function safeJsonParse<T>(json: string | null, fallback: T): T {
  if (!json) return fallback;
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

function mapRow(row: DocumentRow): StoredDocument {
  return {
    dirPath: row.dir_path,
    fileName: row.file_name,
    title: row.title ?? undefined,
    headings: safeJsonParse(row.headings, []),
    content: row.content,
    snapshotId: row.snapshot_id,
  };
}
