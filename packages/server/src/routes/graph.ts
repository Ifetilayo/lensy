import type { FastifyInstance } from "fastify";
import {
  openDatabase,
  NodeRepository,
  EdgeRepository,
  SnapshotRepository,
} from "@terrain/store";

interface GraphPluginOptions {
  dbPath: string;
}

export async function graphRoutes(
  app: FastifyInstance,
  options: GraphPluginOptions
) {
  const db = openDatabase(options.dbPath);
  const nodes = new NodeRepository(db);
  const edges = new EdgeRepository(db);
  const snapshots = new SnapshotRepository(db);

  /** GET /api/graph — full graph for latest snapshot */
  app.get("/graph", async (_request, reply) => {
    const snapshot = snapshots.getLatest();
    if (!snapshot) {
      return reply.code(404).send({ error: "No snapshot found. Run `terrain scan` first." });
    }

    return {
      nodes: nodes.getAll(snapshot.id),
      edges: edges.getAll(snapshot.id),
      snapshot,
    };
  });

  /** GET /api/nodes/:id — single node + its edges */
  app.get<{ Params: { id: string } }>("/nodes/:id", async (request, reply) => {
    const snapshot = snapshots.getLatest();
    if (!snapshot) {
      return reply.code(404).send({ error: "No snapshot found." });
    }

    const node = nodes.getById(request.params.id, snapshot.id);
    if (!node) {
      return reply.code(404).send({ error: "Node not found." });
    }

    return {
      node,
      edges: edges.getForNode(node.id, snapshot.id),
    };
  });
}
