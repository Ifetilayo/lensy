import type { FastifyInstance } from "fastify";
import {
  openDatabase,
  DocumentRepository,
  SnapshotRepository,
} from "@terrain/store";

interface DocsPluginOptions {
  dbPath: string;
}

export async function docsRoutes(
  app: FastifyInstance,
  options: DocsPluginOptions
) {
  const db = openDatabase(options.dbPath);
  const documents = new DocumentRepository(db);
  const snapshots = new SnapshotRepository(db);

  /**
   * GET /api/docs?dir=<relativePath>
   * Returns document(s) for a directory, or all documents if dir is omitted.
   */
  app.get<{
    Querystring: { dir?: string };
  }>("/docs", async (_request, reply) => {
    const snapshot = snapshots.getLatest();
    if (!snapshot) {
      return reply.code(404).send({ error: "No snapshot found." });
    }

    const { dir } = _request.query;

    if (dir !== undefined) {
      return documents.getByDir(snapshot.id, dir);
    }

    return documents.getAll(snapshot.id);
  });
}
