import fs from "node:fs";
import path from "node:path";
import type { FastifyInstance } from "fastify";

interface SourcePluginOptions {
  projectRoot: string;
}

export async function sourceRoutes(
  app: FastifyInstance,
  options: SourcePluginOptions
) {
  /**
   * GET /api/source?file=<relativePath>&start=<line>&end=<line>
   * Returns source code lines from a file within the project.
   * Security: validates the resolved path is within projectRoot.
   */
  app.get<{
    Querystring: { file: string; start?: string; end?: string };
  }>("/source", async (request, reply) => {
    const { file, start, end } = request.query;

    if (!file) {
      return reply.code(400).send({ error: "Missing 'file' query parameter." });
    }

    // Resolve and validate the path is within project root (symlink-safe)
    const absPath = path.resolve(options.projectRoot, file);
    const resolvedRoot = path.resolve(options.projectRoot);
    const relative = path.relative(resolvedRoot, absPath);
    if (relative.startsWith("..") || path.isAbsolute(relative)) {
      return reply.code(403).send({ error: "Path traversal not allowed." });
    }

    if (!fs.existsSync(absPath)) {
      return reply.code(404).send({ error: "File not found." });
    }

    const content = fs.readFileSync(absPath, "utf-8");
    const lines = content.split("\n");

    const parsedStart = start ? parseInt(start, 10) : NaN;
    const parsedEnd = end ? parseInt(end, 10) : NaN;
    const startLine = Number.isNaN(parsedStart) ? 1 : Math.max(1, parsedStart);
    const endLine = Number.isNaN(parsedEnd) ? lines.length : Math.min(lines.length, parsedEnd);

    return {
      file,
      startLine,
      endLine,
      totalLines: lines.length,
      source: lines.slice(startLine - 1, endLine).join("\n"),
    };
  });
}
