import type { Node } from "@terrain/graph";
import { createHash } from "node:crypto";

/** Current prompt version — bump when prompt content changes to invalidate cache */
export const PROMPT_VERSION = "v1";

export interface PromptPair {
  system: string;
  user: string;
}

interface DirectoryEntity {
  name: string;
  type: string;
  signature?: string;
  tags: string[];
}

interface DirectoryInfo {
  relativePath: string;
  files: { name: string; entities: DirectoryEntity[] }[];
}

/** Build prompt for directory-level explanation (scan-time, metadata only — no source code) */
export function buildDirectoryPrompt(dir: DirectoryInfo): PromptPair {
  const system = DIRECTORY_SYSTEM_PROMPT;

  const fileEntries = dir.files
    .map((f) => {
      const entityLines = f.entities
        .map((e) => {
          const tagStr = e.tags.length > 0 ? ` [${e.tags.join(", ")}]` : "";
          const sigStr = e.signature ? `: ${e.signature}` : "";
          return `  - ${e.name} (${e.type})${sigStr}${tagStr}`;
        })
        .join("\n");
      return `- ${f.name}\n${entityLines}`;
    })
    .join("\n");

  const user = `Directory: ${dir.relativePath}/\n\nFiles and entities:\n${fileEntries}`;

  return { system, user };
}

/** Build prompt for entity-level explanation (on-demand, with source code) */
export function buildEntityPrompt(
  node: Node,
  sourceCode: string
): PromptPair {
  const system = ENTITY_SYSTEM_PROMPT;

  let user = `Name: ${node.name}\nType: ${node.type}\nFile: ${node.filePath}`;

  if (node.signature) {
    user += `\nSignature: ${node.signature}`;
  }

  if (node.documentation?.summary) {
    user += `\n\nExisting documentation:\n${node.documentation.summary}`;
  }

  // Detect language from file extension
  const ext = node.filePath.split(".").pop() ?? "";
  const langMap: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    js: "javascript",
    jsx: "javascript",
    py: "python",
    rs: "rust",
    go: "go",
  };
  const lang = langMap[ext] ?? ext;

  user += `\n\nSource code:\n\`\`\`${lang}\n${sourceCode}\n\`\`\``;

  return { system, user };
}

/** Compute SHA-256 hash of the prompt pair (for cache drift detection) */
export function computePromptHash(pair: PromptPair): string {
  const content = JSON.stringify({ system: pair.system, user: pair.user });
  return createHash("sha256").update(content).digest("hex").slice(0, 16);
}

/**
 * Compute a deterministic hash for a system prompt template
 * (not including user-specific data). Used for the prompt_hash safety net.
 */
export function computeTemplateHash(systemPrompt: string, userTemplate: string): string {
  const content = JSON.stringify({ systemPrompt, userTemplate });
  return createHash("sha256").update(content).digest("hex").slice(0, 16);
}

/**
 * Directory explanation prompt — metadata only, no source code.
 * Kept concise since directories are summarized from entity names/types alone.
 */
export const DIRECTORY_SYSTEM_PROMPT = `You are a technical documentation writer for a codebase analysis tool.
Explain what this directory does and its role in the codebase.
Focus on what a developer needs to understand to work with these files.
Describe the directory's responsibility, how its pieces fit together, and any important patterns.
Be concise but thorough — a few sentences is fine for simple utility directories, but use more detail for architecturally significant ones.
Output ONLY the explanation text, nothing else.`;

/**
 * Entity explanation prompt — includes full source code.
 * Depth scales with complexity: simple helpers get brief explanations,
 * complex classes/algorithms get thorough breakdowns.
 */
export const ENTITY_SYSTEM_PROMPT = `You are a technical documentation writer for a codebase analysis tool.
Explain what this code does and why it exists.
Focus on:
- PURPOSE: Why does this exist? What problem does it solve?
- BEHAVIOR: What does it do, step by step for complex logic?
- KEY DESIGN CHOICES: Why is it built this way? What tradeoffs were made?
- EDGE CASES: Any important boundary conditions or error handling worth noting?

Scale your explanation depth to match the code's complexity:
- A simple getter or utility function needs just a sentence or two.
- A complex algorithm, stateful class, or architecturally significant piece deserves a thorough breakdown covering each important aspect.

Help a developer who's never seen this code understand it quickly.
Be specific and educational — don't just restate the signature.
Output ONLY the explanation text, nothing else.`;

export const DIRECTORY_TEMPLATE_HASH = computeTemplateHash(
  DIRECTORY_SYSTEM_PROMPT,
  "Directory: {path}/\n\nFiles and entities:\n{entries}"
);

export const ENTITY_TEMPLATE_HASH = computeTemplateHash(
  ENTITY_SYSTEM_PROMPT,
  "Name: {name}\nType: {type}\nFile: {file}\nSignature: {sig}\n\nSource code:\n{code}"
);
