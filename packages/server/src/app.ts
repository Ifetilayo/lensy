import path from "node:path";
import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import fastifyCors from "@fastify/cors";
import { graphRoutes } from "./routes/graph.js";
import { statsRoutes } from "./routes/stats.js";
import { sourceRoutes } from "./routes/source.js";
import { docsRoutes } from "./routes/docs.js";
import { searchRoutes } from "./routes/search.js";
import { aiRoutes } from "./routes/ai.js";

export interface ServerOptions {
  port: number;
  dbPath: string;
  uiDistPath: string;
  projectRoot: string;
}

export async function startServer(options: ServerOptions) {
  const app = Fastify({ logger: false });

  await app.register(fastifyCors, {
    origin: ["http://localhost:3847", "http://127.0.0.1:3847"],
  });

  // API routes — registered before static so /api/* is handled first
  await app.register(graphRoutes, { prefix: "/api", dbPath: options.dbPath });
  await app.register(statsRoutes, { prefix: "/api", dbPath: options.dbPath });
  await app.register(sourceRoutes, {
    prefix: "/api",
    projectRoot: options.projectRoot,
  });
  await app.register(docsRoutes, { prefix: "/api", dbPath: options.dbPath });
  await app.register(searchRoutes, { prefix: "/api", dbPath: options.dbPath });
  await app.register(aiRoutes, {
    prefix: "/api",
    dbPath: options.dbPath,
    projectRoot: options.projectRoot,
  });

  // Serve built UI as static files
  await app.register(fastifyStatic, {
    root: options.uiDistPath,
    prefix: "/",
    wildcard: false,
  });

  // SPA fallback — serve index.html for non-API routes; return JSON 404 for API
  app.setNotFoundHandler((_request, reply) => {
    if (_request.url.startsWith("/api")) {
      return reply.code(404).send({ error: "Endpoint not found." });
    }
    return reply.sendFile("index.html", options.uiDistPath);
  });

  const address = await app.listen({ port: options.port, host: "127.0.0.1" });
  return { app, address };
}
