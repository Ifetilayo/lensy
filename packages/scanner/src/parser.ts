import Parser from "tree-sitter";
import TypeScript from "tree-sitter-typescript";

// tree-sitter-typescript exports { typescript, tsx } as sub-languages
const tsParser = new Parser();
tsParser.setLanguage(TypeScript.typescript);

const tsxParser = new Parser();
tsxParser.setLanguage(TypeScript.tsx);

/**
 * Parse a source file using tree-sitter.
 * Selects the parser (TypeScript or TSX) based on file extension.
 */
export function parseFile(
  sourceCode: string,
  filePath: string
): Parser.Tree {
  const parser = filePath.endsWith(".tsx") || filePath.endsWith(".jsx")
    ? tsxParser
    : tsParser;

  return parser.parse(sourceCode);
}

export type SyntaxNode = Parser.SyntaxNode;
