import type { SyntaxNode } from "../parser.js";
import type { RawClass, RawMethod, Documentation } from "@terrain/graph";
import { parseJSDoc } from "../jsdoc-parser.js";

/**
 * Extract class declarations and their methods from a tree-sitter AST.
 */
export function visitClasses(
  rootNode: SyntaxNode,
  sourceCode: string
): RawClass[] {
  const classes: RawClass[] = [];

  walkNode(rootNode, (node) => {
    if (node.type === "class_declaration") {
      const cls = extractClass(node, sourceCode);
      if (cls) classes.push(cls);
    }

    // Handle exported classes
    if (node.type === "export_statement") {
      const decl = node.childForFieldName("declaration");
      if (decl?.type === "class_declaration") {
        const cls = extractClass(decl, sourceCode);
        if (cls) {
          cls.isExported = true;
          classes.push(cls);
        }
      }
    }
  });

  return classes;
}

function extractClass(
  node: SyntaxNode,
  sourceCode: string
): RawClass | null {
  const nameNode = node.childForFieldName("name");
  if (!nameNode) return null;

  // Get superclass from heritage clause
  const heritage = node.childForFieldName("heritage");
  let superClass: string | undefined;
  if (heritage) {
    // heritage is like: extends Foo
    const extendsClause = heritage.children.find(
      (c) => c.type === "extends_clause"
    );
    if (extendsClause) {
      const valueNode = extendsClause.childForFieldName("value");
      superClass = valueNode?.text;
    }
  }

  // Extract methods from class body
  const body = node.childForFieldName("body");
  const methods: RawMethod[] = [];

  if (body) {
    for (const child of body.children) {
      if (child.type === "method_definition") {
        const method = extractMethod(child, sourceCode);
        if (method) methods.push(method);
      }
    }
  }

  const isExported = node.parent?.type === "export_statement";

  // Extract JSDoc from preceding sibling
  const documentation = extractDocumentation(node);

  return {
    name: nameNode.text,
    superClass,
    methods,
    startLine: node.startPosition.row + 1,
    endLine: node.endPosition.row + 1,
    isExported,
    source: sourceCode.slice(node.startIndex, node.endIndex),
    documentation,
  };
}

function extractMethod(node: SyntaxNode, sourceCode: string): RawMethod | null {
  const nameNode = node.childForFieldName("name");
  if (!nameNode) return null;

  const params = node.childForFieldName("parameters");
  const returnType = node.childForFieldName("return_type");
  const isAsync = node.children.some((c) => c.type === "async");
  const isStatic = node.children.some((c) => c.type === "static");

  // Determine visibility from accessibility modifier
  let visibility: "public" | "private" | "protected" = "public";
  const accessModifier = node.children.find(
    (c) => c.type === "accessibility_modifier"
  );
  if (accessModifier) {
    visibility = accessModifier.text as "public" | "private" | "protected";
  }

  // Extract JSDoc from preceding sibling within class body
  const documentation = extractDocumentation(node);

  return {
    name: nameNode.text,
    params: params?.text ?? "()",
    returnType: returnType?.text?.replace(/^:\s*/, "") ?? undefined,
    startLine: node.startPosition.row + 1,
    endLine: node.endPosition.row + 1,
    isAsync,
    isStatic,
    visibility,
    source: sourceCode.slice(node.startIndex, node.endIndex),
    documentation,
  };
}

/**
 * Extract JSDoc documentation from preceding sibling comment.
 */
function extractDocumentation(node: SyntaxNode): Documentation | undefined {
  // For exported declarations, check the export_statement's sibling
  const checkNode = node.parent?.type === "export_statement" ? node.parent : node;

  const prev = checkNode.previousNamedSibling;
  if (!prev || prev.type !== "comment") return undefined;

  // JSDoc comment: /** ... */
  if (prev.text.startsWith("/**")) {
    const doc = parseJSDoc(prev.text);
    return hasContent(doc) ? doc : undefined;
  }

  // Inline comments: collect consecutive // comments
  if (prev.text.startsWith("//")) {
    const comments = collectInlineComments(checkNode);
    if (comments.length > 0) {
      return { summary: comments.join(" "), inlineComments: comments };
    }
  }

  return undefined;
}

function collectInlineComments(node: SyntaxNode): string[] {
  const comments: string[] = [];
  let current = node.previousNamedSibling;

  while (current && current.type === "comment" && current.text.startsWith("//")) {
    comments.unshift(current.text.replace(/^\/\/\s?/, "").trim());
    current = current.previousNamedSibling;
  }

  return comments.filter(Boolean);
}

function hasContent(doc: Documentation): boolean {
  return !!(
    doc.summary ||
    doc.params?.length ||
    doc.returns ||
    doc.throws?.length ||
    doc.deprecated ||
    doc.examples?.length ||
    doc.see?.length
  );
}

function walkNode(node: SyntaxNode, visitor: (node: SyntaxNode) => void): void {
  visitor(node);
  for (const child of node.children) {
    walkNode(child, visitor);
  }
}
