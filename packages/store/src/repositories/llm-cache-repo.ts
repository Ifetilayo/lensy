import type Database from "better-sqlite3";

export interface CacheKey {
  contentHash: string;
  promptType: string;
  provider: string;
  model: string;
  promptVersion: string;
}

export interface CacheEntry extends CacheKey {
  promptHash?: string;
  response: string;
  createdAt: string;
}

export interface CacheStats {
  totalEntries: number;
  byProvider: Record<string, number>;
}

export class LlmCacheRepository {
  private getStmt: Database.Statement;
  private setStmt: Database.Statement | null = null;

  constructor(private db: Database.Database) {
    this.getStmt = db.prepare(`
      SELECT * FROM llm_cache
      WHERE content_hash = ? AND prompt_type = ? AND provider = ? AND model = ? AND prompt_version = ?
    `);

    if (!db.readonly) {
      this.setStmt = db.prepare(`
        INSERT OR REPLACE INTO llm_cache (content_hash, prompt_type, provider, model, prompt_version, prompt_hash, response, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
    }
  }

  get(key: CacheKey): CacheEntry | undefined {
    const row = this.getStmt.get(
      key.contentHash,
      key.promptType,
      key.provider,
      key.model,
      key.promptVersion
    ) as CacheRow | undefined;

    if (!row) return undefined;
    return mapCacheRow(row);
  }

  set(entry: Omit<CacheEntry, "createdAt">): void {
    if (!this.setStmt) {
      throw new Error("Cannot write to LLM cache: database is read-only");
    }
    this.setStmt.run(
      entry.contentHash,
      entry.promptType,
      entry.provider,
      entry.model,
      entry.promptVersion,
      entry.promptHash ?? null,
      entry.response,
      new Date().toISOString()
    );
  }

  getStats(): CacheStats {
    const rows = this.db
      .prepare(`SELECT provider, COUNT(*) as count FROM llm_cache GROUP BY provider`)
      .all() as { provider: string; count: number }[];

    const byProvider: Record<string, number> = {};
    let totalEntries = 0;
    for (const row of rows) {
      byProvider[row.provider] = row.count;
      totalEntries += row.count;
    }

    return { totalEntries, byProvider };
  }
}

interface CacheRow {
  content_hash: string;
  prompt_type: string;
  provider: string;
  model: string;
  prompt_version: string;
  prompt_hash: string | null;
  response: string;
  created_at: string;
}

function mapCacheRow(row: CacheRow): CacheEntry {
  return {
    contentHash: row.content_hash,
    promptType: row.prompt_type,
    provider: row.provider,
    model: row.model,
    promptVersion: row.prompt_version,
    promptHash: row.prompt_hash ?? undefined,
    response: row.response,
    createdAt: row.created_at,
  };
}
