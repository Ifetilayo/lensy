import type { FastifyInstance } from "fastify";
import {
  openDatabase,
  NodeRepository,
  EdgeRepository,
  SnapshotRepository,
} from "@terrain/store";

interface StatsPluginOptions {
  dbPath: string;
}

export async function statsRoutes(
  app: FastifyInstance,
  options: StatsPluginOptions
) {
  const db = openDatabase(options.dbPath);
  const nodeRepo = new NodeRepository(db);
  const edgeRepo = new EdgeRepository(db);
  const snapshots = new SnapshotRepository(db);

  /** GET /api/stats — summary counts for the latest snapshot */
  app.get("/stats", async (_request, reply) => {
    const snapshot = snapshots.getLatest();
    if (!snapshot) {
      return reply.code(404).send({ error: "No snapshot found." });
    }

    const allNodes = nodeRepo.getAll(snapshot.id);
    const allEdges = edgeRepo.getAll(snapshot.id);

    // Count nodes by type
    const nodesByType: Record<string, number> = {};
    for (const node of allNodes) {
      nodesByType[node.type] = (nodesByType[node.type] ?? 0) + 1;
    }

    // Count AI explanations
    const aiExplanationCount = nodeRepo.countAiExplanations(snapshot.id);

    return {
      snapshot: {
        id: snapshot.id,
        createdAt: snapshot.createdAt,
        projectName: snapshot.projectName,
      },
      nodeCount: allNodes.length,
      edgeCount: allEdges.length,
      fileCount: snapshot.fileCount,
      nodesByType,
      aiExplanationCount,
    };
  });
}
