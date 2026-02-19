import { createHash } from "node:crypto";

/**
 * Generate a deterministic node ID from its key properties.
 * Uses SHA-256 truncated to 16 hex chars (64 bits of entropy).
 * Same file + name + type will always produce the same ID across scans.
 */
export function generateNodeId(
  filePath: string,
  name: string,
  type: string
): string {
  const input = `${filePath}::${name}::${type}`;
  return createHash("sha256").update(input).digest("hex").slice(0, 16);
}

/**
 * Generate a content hash for change detection.
 * Used to detect if a function/class body has changed between scans.
 */
export function generateContentHash(sourceCode: string): string {
  return createHash("sha256").update(sourceCode).digest("hex").slice(0, 16);
}
