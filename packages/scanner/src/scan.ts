import fs from "node:fs";
import path from "node:path";
import type { RawFileData } from "@lensy/graph";
import { discoverFiles } from "./file-discovery.js";
import { parseFile } from "./parser.js";
import { visitFunctions } from "./visitors/function-visitor.js";
import { visitClasses } from "./visitors/class-visitor.js";
import { visitImports } from "./visitors/import-visitor.js";
import { visitExports } from "./visitors/export-visitor.js";
import type { ScanOptions, ScanResult, ScanError } from "./types.js";

/**
 * Scan a project directory: discover files, parse each with tree-sitter,
 * and extract functions, classes, imports, and exports.
 *
 * Gracefully handles parse errors per file — logs a warning and continues.
 */
export async function scanProject(
  rootPath: string,
  options?: ScanOptions
): Promise<ScanResult> {
  const start = Date.now();
  const absRoot = path.resolve(rootPath);

  const filePaths = await discoverFiles(absRoot, {
    include: options?.include,
    ignore: options?.ignore,
  });

  const files: RawFileData[] = [];
  const errors: ScanError[] = [];

  for (let i = 0; i < filePaths.length; i++) {
    const filePath = filePaths[i];
    const relativePath = path.relative(absRoot, filePath);

    options?.onProgress?.(i + 1, filePaths.length, relativePath);

    try {
      const source = fs.readFileSync(filePath, "utf-8");
      const tree = parseFile(source, filePath);
      const rootNode = tree.rootNode;

      const functions = visitFunctions(rootNode, source);
      const classes = visitClasses(rootNode, source);
      const imports = visitImports(rootNode);
      const exports = visitExports(rootNode);

      files.push({
        filePath,
        relativePath,
        lineCount: source.split("\n").length,
        functions,
        classes,
        imports,
        exports,
        source,
      });
    } catch (err) {
      errors.push({
        filePath: relativePath,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return {
    files,
    errors,
    duration: Date.now() - start,
  };
}
