import type { FastifyInstance } from "fastify";
import {
  createDatabase,
  NodeRepository,
  SnapshotRepository,
  LlmCacheRepository,
} from "@terrain/store";
import { loadConfig, resolveProvider, enrichEntity } from "@terrain/ai";

interface AiPluginOptions {
  dbPath: string;
  projectRoot: string;
}

export async function aiRoutes(
  app: FastifyInstance,
  options: AiPluginOptions
) {
  /**
   * POST /api/ai/explain — generate an AI explanation for a single entity.
   * Uses the read-write database since it writes back to the node + cache.
   */
  app.post<{
    Body: { nodeId: string };
  }>("/ai/explain", async (request, reply) => {
    const { nodeId } = request.body ?? {};

    if (!nodeId) {
      return reply.code(400).send({ error: "Missing nodeId in request body." });
    }

    // Open a read-write db for this request
    const db = createDatabase(options.projectRoot);
    try {
      const snapshotRepo = new SnapshotRepository(db);
      const nodeRepo = new NodeRepository(db);
      const cacheRepo = new LlmCacheRepository(db);

      const snapshot = snapshotRepo.getLatest();
      if (!snapshot) {
        return reply.code(404).send({ error: "No snapshot found." });
      }

      const node = nodeRepo.getById(nodeId, snapshot.id);
      if (!node) {
        return reply.code(404).send({ error: "Node not found." });
      }

      // If already has an explanation, return it from db
      if (node.aiExplanation) {
        return { explanation: node.aiExplanation, cached: true };
      }

      // Load LLM config and resolve provider
      const config = loadConfig(options.projectRoot);
      const provider = await resolveProvider(config);

      if (!provider || !(await provider.isAvailable())) {
        return reply.code(503).send({
          error: "No LLM provider configured. Set OPENAI_API_KEY, ANTHROPIC_API_KEY, GOOGLE_API_KEY, or run Ollama.",
        });
      }

      const explanation = await enrichEntity({
        node,
        snapshotId: snapshot.id,
        projectRoot: options.projectRoot,
        provider,
        cacheRepo,
        nodeRepo,
      });

      return { explanation, cached: false };
    } finally {
      db.close();
    }
  });
}
