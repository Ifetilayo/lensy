import fg from "fast-glob";
import path from "node:path";

const DEFAULT_PATTERNS = ["**/*.ts", "**/*.tsx", "**/*.js", "**/*.jsx"];

const DEFAULT_IGNORE = [
  "**/node_modules/**",
  "**/dist/**",
  "**/build/**",
  "**/.git/**",
  "**/.next/**",
  "**/.terrain/**",
  "**/*.min.js",
  "**/*.d.ts",
  "**/coverage/**",
  "**/__snapshots__/**",
];

export interface DiscoverOptions {
  include?: string[];
  ignore?: string[];
}

/**
 * Discover source files in a project directory using fast-glob.
 * Returns absolute file paths sorted for deterministic output.
 */
export async function discoverFiles(
  rootPath: string,
  options?: DiscoverOptions
): Promise<string[]> {
  const patterns = options?.include ?? DEFAULT_PATTERNS;
  const ignore = [...DEFAULT_IGNORE, ...(options?.ignore ?? [])];

  const files = await fg(patterns, {
    cwd: path.resolve(rootPath),
    absolute: true,
    ignore,
    dot: false,
    onlyFiles: true,
  });

  return files.sort();
}

const DOC_PATTERNS = [
  "**/README.md",
  "**/ARCHITECTURE.md",
  "**/CONTRIBUTING.md",
  "docs/**/*.md",
];

/**
 * Discover documentation files (README, ARCHITECTURE, CONTRIBUTING, docs/).
 * Uses the same ignore patterns as source file discovery.
 */
export async function discoverDocFiles(
  rootPath: string,
  ignore?: string[]
): Promise<string[]> {
  const ignorePatterns = [...DEFAULT_IGNORE, ...(ignore ?? [])];

  const files = await fg(DOC_PATTERNS, {
    cwd: path.resolve(rootPath),
    absolute: true,
    ignore: ignorePatterns,
    dot: false,
    onlyFiles: true,
  });

  return files.sort();
}
