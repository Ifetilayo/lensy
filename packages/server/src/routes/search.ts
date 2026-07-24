import type { FastifyInstance } from "fastify";
import {
  openDatabase,
  NodeRepository,
  SnapshotRepository,
} from "@terrain/store";

interface SearchPluginOptions {
  dbPath: string;
}

export async function searchRoutes(
  app: FastifyInstance,
  options: SearchPluginOptions
) {
  const db = openDatabase(options.dbPath);
  const nodeRepo = new NodeRepository(db);
  const snapshots = new SnapshotRepository(db);

  /**
   * GET /api/search?q=<text>&type=<nodeType>
   * Text search on node names and file paths using SQL LIKE.
   */
  app.get<{
    Querystring: { q?: string; type?: string };
  }>("/search", async (request, reply) => {
    const snapshot = snapshots.getLatest();
    if (!snapshot) {
      return reply.code(404).send({ error: "No snapshot found." });
    }

    const { q, type } = request.query;
    if (!q || q.trim().length === 0) {
      return { results: [] };
    }

    let results = nodeRepo.search(snapshot.id, q.trim());

    // Optional type filter — validate against known NodeTypes
    const VALID_TYPES = ["file", "function", "class", "method", "variable", "component"];
    if (type && VALID_TYPES.includes(type)) {
      results = results.filter((n) => n.type === type);
    }

    // Limit results to prevent huge payloads
    return { results: results.slice(0, 50) };
  });
}
