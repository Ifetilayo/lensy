import type { SyntaxNode } from "../parser.js";
import type { RawExport } from "@terrain/graph";

/**
 * Extract export declarations from a tree-sitter AST.
 */
export function visitExports(rootNode: SyntaxNode): RawExport[] {
  const exports: RawExport[] = [];

  for (const child of rootNode.children) {
    if (child.type === "export_statement") {
      const extracted = extractExport(child);
      exports.push(...extracted);
    }
  }

  return exports;
}

function extractExport(node: SyntaxNode): RawExport[] {
  const results: RawExport[] = [];
  const isDefault = node.children.some((c) => c.text === "default");

  // Re-export: export { Foo } from './bar'
  const sourceNode = node.childForFieldName("source");
  const reExportSource = sourceNode?.text.replace(/['"]/g, "");

  // Export declaration: export function/class/const
  const declaration = node.childForFieldName("declaration");
  if (declaration) {
    const nameNode = declaration.childForFieldName("name");
    if (nameNode) {
      results.push({
        name: nameNode.text,
        isDefault,
        isReExport: false,
      });
    }

    // export const { a, b } = ... (destructured, skip for M0)
    // export const foo = ..., bar = ...
    if (declaration.type === "lexical_declaration") {
      for (const child of declaration.children) {
        if (child.type === "variable_declarator") {
          const varName = child.childForFieldName("name");
          if (varName) {
            results.push({
              name: varName.text,
              isDefault: false,
              isReExport: false,
            });
          }
        }
      }
    }

    return results;
  }

  // Named exports: export { Foo, Bar }
  for (const child of node.children) {
    if (child.type === "export_clause") {
      for (const specifier of child.children) {
        if (specifier.type === "export_specifier") {
          const nameNode = specifier.childForFieldName("name");
          if (nameNode) {
            results.push({
              name: nameNode.text,
              isDefault: false,
              isReExport: !!reExportSource,
              source: reExportSource,
            });
          }
        }
      }
    }
  }

  // export default <expression> (unnamed)
  if (isDefault && results.length === 0) {
    results.push({
      name: "default",
      isDefault: true,
      isReExport: false,
    });
  }

  return results;
}
