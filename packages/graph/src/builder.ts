import path from "node:path";
import ts from "typescript";
import type {
  Node,
  Edge,
  CodeGraph,
  ProjectMetadata,
  NodeType,
  Documentation,
} from "./types.js";
import { generateNodeId, generateContentHash } from "./id.js";

/** Raw output from scanner visitors — one per file. */
export interface RawFileData {
  filePath: string;
  relativePath: string;
  lineCount: number;
  functions: RawFunction[];
  classes: RawClass[];
  imports: RawImport[];
  exports: RawExport[];
  source: string;
}

export interface RawFunction {
  name: string;
  params: string;
  returnType?: string;
  startLine: number;
  endLine: number;
  isAsync: boolean;
  isExported: boolean;
  isGenerator: boolean;
  source: string;
  documentation?: Documentation;
}

export interface RawClass {
  name: string;
  superClass?: string;
  methods: RawMethod[];
  startLine: number;
  endLine: number;
  isExported: boolean;
  source: string;
  documentation?: Documentation;
}

export interface RawMethod {
  name: string;
  params: string;
  returnType?: string;
  startLine: number;
  endLine: number;
  isAsync: boolean;
  isStatic: boolean;
  visibility: "public" | "private" | "protected";
  source?: string;
  documentation?: Documentation;
}

export interface RawDocument {
  filePath: string;
  relativePath: string;
  title?: string;
  headings: { level: number; text: string; line: number }[];
  content: string;
  lineCount: number;
}

export interface RawImport {
  source: string;
  names: ImportedName[];
  isTypeOnly: boolean;
}

export interface ImportedName {
  name: string;
  alias?: string;
  isDefault: boolean;
  isNamespace: boolean;
}

export interface RawExport {
  name: string;
  isDefault: boolean;
  isReExport: boolean;
  source?: string;
}

/**
 * Build a CodeGraph from raw scanner output.
 * Creates file nodes, entity nodes, contains edges, and import edges.
 * Uses ts.resolveModuleName for accurate import path resolution.
 */
export function buildGraph(
  files: RawFileData[],
  metadata: ProjectMetadata
): CodeGraph {
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  // Build lookups for import resolution
  const pathToFileId = new Map<string, string>();
  const absPathToRelPath = new Map<string, string>();

  for (const file of files) {
    const fileId = generateNodeId(file.relativePath, file.relativePath, "file");
    pathToFileId.set(file.relativePath, fileId);
    absPathToRelPath.set(file.filePath, file.relativePath);
  }

  // Set up ts.resolveModuleName with a lightweight CompilerHost
  const compilerOptions = loadCompilerOptions(metadata.projectRoot);
  const moduleResolutionHost = createModuleResolutionHost();

  for (const file of files) {
    const fileId = pathToFileId.get(file.relativePath)!;

    // Create file node
    nodes.push({
      id: fileId,
      type: "file",
      name: path.basename(file.relativePath),
      filePath: file.relativePath,
      startLine: 1,
      endLine: file.lineCount,
      tags: [],
      contentHash: generateContentHash(file.source),
    });

    // Create function nodes
    for (const fn of file.functions) {
      const nodeType: NodeType = isReactComponent(fn.name)
        ? "component"
        : "function";
      const nodeId = generateNodeId(file.relativePath, fn.name, nodeType);
      const tags: string[] = [];
      if (fn.isAsync) tags.push("async");
      if (fn.isExported) tags.push("exported");
      if (fn.isGenerator) tags.push("generator");

      nodes.push({
        id: nodeId,
        type: nodeType,
        name: fn.name,
        filePath: file.relativePath,
        startLine: fn.startLine,
        endLine: fn.endLine,
        parentId: fileId,
        signature: `${fn.params}${fn.returnType ? ` → ${fn.returnType}` : ""}`,
        tags,
        contentHash: generateContentHash(fn.source),
        documentation: fn.documentation,
      });

      edges.push({ source: fileId, target: nodeId, type: "contains" });
    }

    // Create class + method nodes
    for (const cls of file.classes) {
      const classId = generateNodeId(file.relativePath, cls.name, "class");
      const tags: string[] = [];
      if (cls.isExported) tags.push("exported");

      nodes.push({
        id: classId,
        type: "class",
        name: cls.name,
        filePath: file.relativePath,
        startLine: cls.startLine,
        endLine: cls.endLine,
        parentId: fileId,
        tags,
        contentHash: generateContentHash(cls.source),
        documentation: cls.documentation,
      });

      edges.push({ source: fileId, target: classId, type: "contains" });

      if (cls.superClass) {
        edges.push({
          source: classId,
          target: cls.superClass,
          type: "extends",
          metadata: { superClass: cls.superClass },
        });
      }

      for (const method of cls.methods) {
        const methodId = generateNodeId(
          file.relativePath,
          `${cls.name}.${method.name}`,
          "method"
        );
        const methodTags: string[] = [];
        if (method.isAsync) methodTags.push("async");
        if (method.isStatic) methodTags.push("static");
        if (method.visibility !== "public") methodTags.push(method.visibility);

        nodes.push({
          id: methodId,
          type: "method",
          name: `${cls.name}.${method.name}`,
          filePath: file.relativePath,
          startLine: method.startLine,
          endLine: method.endLine,
          parentId: classId,
          signature: `${method.params}${method.returnType ? ` → ${method.returnType}` : ""}`,
          tags: methodTags,
          documentation: method.documentation,
        });

        edges.push({ source: classId, target: methodId, type: "contains" });
      }
    }

    // Create import edges between files using ts.resolveModuleName
    for (const imp of file.imports) {
      const resolved = ts.resolveModuleName(
        imp.source,
        file.filePath,
        compilerOptions,
        moduleResolutionHost
      );

      if (resolved.resolvedModule) {
        const resolvedAbsPath = resolved.resolvedModule.resolvedFileName;
        const resolvedRelPath = absPathToRelPath.get(resolvedAbsPath);

        // Only create edge if resolved file is within our scanned project
        if (resolvedRelPath) {
          const targetFileId = pathToFileId.get(resolvedRelPath)!;
          const importedNames = imp.names.map((n) => n.name).join(", ");
          edges.push({
            source: fileId,
            target: targetFileId,
            type: "imports",
            metadata: {
              names: importedNames,
              isTypeOnly: String(imp.isTypeOnly),
            },
          });
        }
        // If not in our project → external package, skip (no edge)
      }
    }
  }

  // Resolve extends edges — replace class name targets with actual node IDs
  for (const edge of edges) {
    if (edge.type === "extends" && !edge.target.match(/^[0-9a-f]{16}$/)) {
      const targetNode = nodes.find(
        (n) => n.type === "class" && n.name === edge.target
      );
      if (targetNode) {
        edge.target = targetNode.id;
      }
    }
  }

  return { nodes, edges, metadata };
}

/**
 * Load tsconfig.json compilerOptions from project root.
 * Falls back to sensible defaults if no tsconfig exists.
 */
function loadCompilerOptions(projectRoot: string): ts.CompilerOptions {
  const configPath = ts.findConfigFile(projectRoot, ts.sys.fileExists, "tsconfig.json");
  if (configPath) {
    const configFile = ts.readConfigFile(configPath, ts.sys.readFile);
    if (!configFile.error) {
      const parsed = ts.parseJsonConfigFileContent(
        configFile.config,
        ts.sys,
        path.dirname(configPath)
      );
      return parsed.options;
    }
  }

  // Fallback defaults for projects without tsconfig
  return {
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ES2022,
    allowJs: true,
    resolveJsonModule: true,
    baseUrl: projectRoot,
  };
}

/**
 * Create a minimal ModuleResolutionHost for ts.resolveModuleName.
 * Uses ts.sys for file operations — no full program needed.
 */
function createModuleResolutionHost(): ts.ModuleResolutionHost {
  return {
    fileExists: ts.sys.fileExists,
    readFile: ts.sys.readFile,
    directoryExists: ts.sys.directoryExists,
  };
}

/** Heuristic: PascalCase names starting with uppercase are likely React components. */
function isReactComponent(name: string): boolean {
  return /^[A-Z][a-zA-Z0-9]*$/.test(name);
}
