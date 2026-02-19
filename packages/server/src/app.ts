import path from "node:path";
import Fastify from "fastify";
import fastifyStatic from "@fastify/static";
import fastifyCors from "@fastify/cors";
import { graphRoutes } from "./routes/graph.js";
import { statsRoutes } from "./routes/stats.js";
import { sourceRoutes } from "./routes/source.js";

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

  // Serve built UI as static files
  await app.register(fastifyStatic, {
    root: options.uiDistPath,
    prefix: "/",
    wildcard: false,
  });

  // SPA fallback — serve index.html for non-API, non-file routes
  app.setNotFoundHandler((_request, reply) => {
    return reply.sendFile("index.html", options.uiDistPath);
  });

  const address = await app.listen({ port: options.port, host: "127.0.0.1" });
  return { app, address };
}
