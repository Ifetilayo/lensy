import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import type { Node } from "@terrain/graph";
import type { LlmCacheRepository } from "@terrain/store";
import type { LLMProvider } from "./provider.js";
import {
  buildDirectoryPrompt,
  buildEntityPrompt,
  PROMPT_VERSION,
  DIRECTORY_TEMPLATE_HASH,
  ENTITY_TEMPLATE_HASH,
} from "./prompts.js";

/** Max concurrent LLM API calls during directory enrichment */
const CONCURRENCY = 5;

export interface EnrichmentResult {
  processed: number;
  cached: number;
  errors: number;
  duration: number;
}

export interface DirectoryEnrichOptions {
  nodes: Node[];
  snapshotId: string;
  projectRoot: string;
  provider: LLMProvider;
  cacheRepo: LlmCacheRepository;
  nodeRepo: { updateAiExplanation(nodeId: string, snapshotId: string, explanation: string): void };
  onProgress?: (current: number, total: number, dirPath: string) => void;
}

export interface EntityEnrichOptions {
  node: Node;
  snapshotId: string;
  projectRoot: string;
  provider: LLMProvider;
  cacheRepo: LlmCacheRepository;
  nodeRepo: { updateAiExplanation(nodeId: string, snapshotId: string, explanation: string): void };
}

/**
 * Scan-time: generate directory explanations from metadata (no source code).
 * Groups nodes by directory, builds a metadata-only prompt per directory,
 * checks cache, and calls the LLM for cache misses.
 *
 * LLM calls run in parallel (up to CONCURRENCY). Cache reads and db writes
 * are synchronous (better-sqlite3) so they don't block the event loop.
 */
export async function enrichDirectories(
  options: DirectoryEnrichOptions
): Promise<EnrichmentResult> {
  const start = Date.now();
  const { nodes, snapshotId, projectRoot, provider, cacheRepo, nodeRepo, onProgress } = options;

  // Group non-file nodes by directory
  const dirMap = new Map<string, { files: Map<string, Node[]> }>();

  for (const node of nodes) {
    if (node.type === "file") continue;

    const relPath = path.relative(projectRoot, node.filePath);
    const dirPath = path.dirname(relPath);
    const fileName = path.basename(relPath);

    if (!dirMap.has(dirPath)) {
      dirMap.set(dirPath, { files: new Map() });
    }
    const dir = dirMap.get(dirPath)!;
    if (!dir.files.has(fileName)) {
      dir.files.set(fileName, []);
    }
    dir.files.get(fileName)!.push(node);
  }

  const directories = Array.from(dirMap.entries()).sort((a, b) =>
    a[0].localeCompare(b[0])
  );

  let processed = 0;
  let cached = 0;
  let errors = 0;
  let completed = 0;

  // Process a single directory: check cache, call LLM if needed, store result
  async function processDirectory(
    dirPath: string,
    files: Map<string, Node[]>
  ): Promise<void> {
    try {
      const directoryHash = computeDirectoryHash(files, dirPath);

      const cacheKey = {
        contentHash: directoryHash,
        promptType: "directory_explanation",
        provider: provider.name,
        model: provider.model,
        promptVersion: PROMPT_VERSION,
      };

      const cachedEntry = cacheRepo.get(cacheKey);

      if (cachedEntry) {
        if (cachedEntry.promptHash && cachedEntry.promptHash !== DIRECTORY_TEMPLATE_HASH) {
          console.warn("  cache drift detected: prompt content changed without version bump");
        } else {
          cached++;
          storeDirectoryExplanation(cachedEntry.response, dirPath, nodes, snapshotId, projectRoot, nodeRepo);
          return;
        }
      }

      // Build prompt from metadata only
      const dirInfo = {
        relativePath: dirPath,
        files: Array.from(files.entries())
          .sort((a, b) => a[0].localeCompare(b[0]))
          .map(([name, entities]) => ({
            name,
            entities: entities.map((e) => ({
              name: e.name,
              type: e.type,
              signature: e.signature,
              tags: e.tags,
            })),
          })),
      };

      const prompt = buildDirectoryPrompt(dirInfo);

      // This is the slow part — parallelize these across directories
      const explanation = await provider.complete(prompt.user, {
        systemPrompt: prompt.system,
        temperature: 0.3,
        maxTokens: 500,
      });

      // DB writes are synchronous (better-sqlite3), safe to call here
      cacheRepo.set({
        ...cacheKey,
        promptHash: DIRECTORY_TEMPLATE_HASH,
        response: explanation,
      });

      storeDirectoryExplanation(explanation, dirPath, nodes, snapshotId, projectRoot, nodeRepo);
      processed++;
    } catch (err) {
      errors++;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`  Warning: failed to generate explanation for ${dirPath}: ${msg}`);
    } finally {
      completed++;
      onProgress?.(completed, directories.length, dirPath);
    }
  }

  // Run with bounded concurrency
  await runWithConcurrency(
    directories.map(([dirPath, { files }]) => () => processDirectory(dirPath, files)),
    CONCURRENCY
  );

  return {
    processed,
    cached,
    errors,
    duration: Date.now() - start,
  };
}

/**
 * On-demand: generate a single entity explanation from source code.
 * Called by the server when a user clicks an entity in the UI.
 */
export async function enrichEntity(
  options: EntityEnrichOptions
): Promise<string> {
  const { node, snapshotId, projectRoot, provider, cacheRepo, nodeRepo } = options;

  // Check cache first
  if (node.contentHash) {
    const cacheKey = {
      contentHash: node.contentHash,
      promptType: "entity_explanation",
      provider: provider.name,
      model: provider.model,
      promptVersion: PROMPT_VERSION,
    };

    const cachedEntry = cacheRepo.get(cacheKey);
    if (cachedEntry) {
      if (cachedEntry.promptHash && cachedEntry.promptHash !== ENTITY_TEMPLATE_HASH) {
        console.warn("  cache drift detected: prompt content changed without version bump");
      } else {
        if (!node.aiExplanation) {
          nodeRepo.updateAiExplanation(node.id, snapshotId, cachedEntry.response);
        }
        return cachedEntry.response;
      }
    }
  }

  // Read source file from disk
  const absPath = path.isAbsolute(node.filePath)
    ? node.filePath
    : path.join(projectRoot, node.filePath);

  if (!fs.existsSync(absPath)) {
    throw new Error(`Source file not found: ${absPath}`);
  }

  const fullSource = fs.readFileSync(absPath, "utf-8");
  const lines = fullSource.split("\n");
  const sourceSlice = lines.slice(node.startLine - 1, node.endLine).join("\n");

  const prompt = buildEntityPrompt(node, sourceSlice);
  const explanation = await provider.complete(prompt.user, {
    systemPrompt: prompt.system,
    temperature: 0.3,
    maxTokens: 2048,
  });

  if (node.contentHash) {
    cacheRepo.set({
      contentHash: node.contentHash,
      promptType: "entity_explanation",
      provider: provider.name,
      model: provider.model,
      promptVersion: PROMPT_VERSION,
      promptHash: ENTITY_TEMPLATE_HASH,
      response: explanation,
    });
  }

  nodeRepo.updateAiExplanation(node.id, snapshotId, explanation);
  return explanation;
}

/** Store a directory explanation on the file nodes belonging to that directory */
function storeDirectoryExplanation(
  explanation: string,
  dirPath: string,
  allNodes: Node[],
  snapshotId: string,
  projectRoot: string,
  nodeRepo: { updateAiExplanation(nodeId: string, snapshotId: string, explanation: string): void }
): void {
  for (const node of allNodes) {
    if (node.type !== "file") continue;
    const relPath = path.relative(projectRoot, node.filePath);
    const nodeDir = path.dirname(relPath);
    if (nodeDir === dirPath && !node.aiExplanation) {
      nodeRepo.updateAiExplanation(node.id, snapshotId, explanation);
    }
  }
}

/** Compute a deterministic hash of a directory's entity metadata. */
function computeDirectoryHash(
  files: Map<string, Node[]>,
  dirPath: string
): string {
  const digest = Array.from(files.entries())
    .flatMap(([, entities]) =>
      entities.map((e) => ({
        id: e.id,
        type: e.type,
        name: e.name,
        signature: e.signature,
        tags: e.tags,
        contentHash: e.contentHash,
      }))
    )
    .sort((a, b) => a.id.localeCompare(b.id));

  const fileNames = Array.from(files.keys()).sort();
  const content = JSON.stringify({ dir: dirPath, entities: digest, files: fileNames });
  return createHash("sha256").update(content).digest("hex").slice(0, 16);
}

/**
 * Run async tasks with bounded concurrency.
 * Like Promise.all but limits how many run simultaneously.
 */
async function runWithConcurrency(
  tasks: (() => Promise<void>)[],
  limit: number
): Promise<void> {
  let index = 0;
  const workers = Array.from({ length: Math.min(limit, tasks.length) }, async () => {
    while (index < tasks.length) {
      const current = index++;
      await tasks[current]();
    }
  });
  await Promise.all(workers);
}
