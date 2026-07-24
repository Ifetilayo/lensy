import type { SyntaxNode } from "../parser.js";
import type { RawFunction } from "@terrain/graph";
import { parseJSDoc, parseInlineComments } from "../jsdoc-parser.js";
import type { Documentation } from "@terrain/graph";

/**
 * Extract function declarations and arrow function expressions from a tree-sitter AST.
 *
 * Handles:
 *   - function foo() {}
 *   - async function foo() {}
 *   - function* foo() {}
 *   - const foo = () => {}
 *   - const foo = async () => {}
 *   - export function foo() {}
 *   - export default function foo() {}
 */
export function visitFunctions(
  rootNode: SyntaxNode,
  sourceCode: string
): RawFunction[] {
  const functions: RawFunction[] = [];

  walkNode(rootNode, (node) => {
    // Handle function_declaration and generator_function_declaration
    if (
      node.type === "function_declaration" ||
      node.type === "generator_function_declaration"
    ) {
      const fn = extractFunctionDeclaration(node, sourceCode);
      if (fn) functions.push(fn);
      return;
    }

    // Handle arrow functions: const foo = () => {}
    // These appear as: lexical_declaration → variable_declarator → arrow_function
    if (node.type === "variable_declarator") {
      const init = node.childForFieldName("value");
      if (init && (init.type === "arrow_function" || init.type === "function_expression")) {
        const fn = extractArrowOrFunctionExpression(node, init, sourceCode);
        if (fn) functions.push(fn);
      }
      return;
    }

    // Handle export default function
    if (node.type === "export_statement") {
      const decl = node.childForFieldName("declaration");
      if (
        decl &&
        (decl.type === "function_declaration" ||
          decl.type === "generator_function_declaration")
      ) {
        const fn = extractFunctionDeclaration(decl, sourceCode);
        if (fn) {
          fn.isExported = true;
          functions.push(fn);
        }
      }
    }
  });

  return functions;
}

function extractFunctionDeclaration(
  node: SyntaxNode,
  sourceCode: string
): RawFunction | null {
  const nameNode = node.childForFieldName("name");
  if (!nameNode) return null;

  const params = node.childForFieldName("parameters");
  const returnType = node.childForFieldName("return_type");
  const isAsync = node.children.some((c) => c.type === "async");
  const isGenerator = node.type === "generator_function_declaration";

  // Check if parent is an export statement
  const isExported =
    node.parent?.type === "export_statement" ||
    node.previousNamedSibling?.type === "export_statement";

  // Extract JSDoc from preceding sibling comment
  const documentation = extractDocumentation(node);

  return {
    name: nameNode.text,
    params: params?.text ?? "()",
    returnType: returnType?.text?.replace(/^:\s*/, "") ?? undefined,
    startLine: node.startPosition.row + 1,
    endLine: node.endPosition.row + 1,
    isAsync,
    isExported,
    isGenerator,
    source: sourceCode.slice(node.startIndex, node.endIndex),
    documentation,
  };
}

function extractArrowOrFunctionExpression(
  declarator: SyntaxNode,
  init: SyntaxNode,
  sourceCode: string
): RawFunction | null {
  const nameNode = declarator.childForFieldName("name");
  if (!nameNode) return null;

  const params = init.childForFieldName("parameters");
  const returnType = init.childForFieldName("return_type");

  // For arrow functions, async is a child of the arrow_function node
  const asyncCheck = init.children.some((c) => c.type === "async");

  // Check if the lexical_declaration is inside an export_statement
  const lexicalDecl = declarator.parent;
  const isExported = lexicalDecl?.parent?.type === "export_statement";

  // Use the full lexical_declaration extent for line range
  const scopeNode = lexicalDecl ?? declarator;

  // Extract JSDoc: for arrow functions, comment precedes the lexical_declaration
  const documentation = extractDocumentation(scopeNode);

  return {
    name: nameNode.text,
    params: params?.text ?? "()",
    returnType: returnType?.text?.replace(/^:\s*/, "") ?? undefined,
    startLine: scopeNode.startPosition.row + 1,
    endLine: scopeNode.endPosition.row + 1,
    isAsync: asyncCheck,
    isExported,
    isGenerator: false,
    source: sourceCode.slice(scopeNode.startIndex, scopeNode.endIndex),
    documentation,
  };
}

/**
 * Extract documentation from preceding sibling comments.
 * Looks for JSDoc (/** ... *​/) and inline (//) comments above a declaration.
 */
function extractDocumentation(node: SyntaxNode): Documentation | undefined {
  // Check for export_statement wrapper — if the declaration is inside
  // an export statement, the comment precedes the export, not the declaration
  const checkNode = node.parent?.type === "export_statement" ? node.parent : node;

  const prev = checkNode.previousNamedSibling;
  if (!prev) return undefined;

  // JSDoc comment: /** ... */
  if (prev.type === "comment" && prev.text.startsWith("/**")) {
    const doc = parseJSDoc(prev.text);
    // Also collect inline comments between JSDoc and any prior code
    const inlineComments = collectInlineComments(prev);
    if (inlineComments.length > 0) {
      doc.inlineComments = inlineComments;
    }
    return hasContent(doc) ? doc : undefined;
  }

  // Inline comments: // ... (may be multiple consecutive lines)
  if (prev.type === "comment" && prev.text.startsWith("//")) {
    const inlineComments = collectInlineCommentsFrom(checkNode);
    if (inlineComments.length > 0) {
      const summary = inlineComments.join(" ");
      return { summary, inlineComments };
    }
  }

  return undefined;
}

/**
 * Walk backward from a node collecting consecutive // comments.
 */
function collectInlineCommentsFrom(node: SyntaxNode): string[] {
  const comments: string[] = [];
  let current = node.previousNamedSibling;

  while (current && current.type === "comment" && current.text.startsWith("//")) {
    comments.unshift(current.text.replace(/^\/\/\s?/, "").trim());
    current = current.previousNamedSibling;
  }

  return comments.filter(Boolean);
}

/**
 * Collect inline // comments that appear before a JSDoc comment.
 */
function collectInlineComments(jsDocNode: SyntaxNode): string[] {
  const comments: string[] = [];
  let current = jsDocNode.previousNamedSibling;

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
    doc.see?.length ||
    doc.inlineComments?.length
  );
}

/** Walk tree-sitter nodes depth-first, calling visitor on each. */
function walkNode(node: SyntaxNode, visitor: (node: SyntaxNode) => void): void {
  visitor(node);
  for (const child of node.children) {
    walkNode(child, visitor);
  }
}
