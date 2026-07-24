import type { SyntaxNode } from "../parser.js";
import type { RawImport, ImportedName } from "@terrain/graph";

/**
 * Extract import statements from a tree-sitter AST.
 */
export function visitImports(rootNode: SyntaxNode): RawImport[] {
  const imports: RawImport[] = [];

  for (const child of rootNode.children) {
    if (child.type === "import_statement") {
      const imp = extractImport(child);
      if (imp) imports.push(imp);
    }
  }

  return imports;
}

function extractImport(node: SyntaxNode): RawImport | null {
  const sourceNode = node.childForFieldName("source");
  if (!sourceNode) return null;

  // Remove quotes from the import path
  const source = sourceNode.text.replace(/['"]/g, "");

  const isTypeOnly = node.children.some(
    (c) => c.type === "type" || c.text === "type"
  );

  const names: ImportedName[] = [];

  for (const child of node.children) {
    // Default import: import Foo from '...'
    if (child.type === "identifier") {
      names.push({ name: child.text, isDefault: true, isNamespace: false });
    }

    // Namespace import: import * as Foo from '...'
    if (child.type === "namespace_import") {
      const alias = child.children.find((c) => c.type === "identifier");
      if (alias) {
        names.push({
          name: "*",
          alias: alias.text,
          isDefault: false,
          isNamespace: true,
        });
      }
    }

    // Named imports: import { Foo, Bar as Baz } from '...'
    if (child.type === "named_imports") {
      for (const specifier of child.children) {
        if (specifier.type === "import_specifier") {
          const nameNode = specifier.childForFieldName("name");
          const aliasNode = specifier.childForFieldName("alias");
          if (nameNode) {
            names.push({
              name: nameNode.text,
              alias: aliasNode?.text,
              isDefault: false,
              isNamespace: false,
            });
          }
        }
      }
    }
  }

  return { source, names, isTypeOnly };
}
