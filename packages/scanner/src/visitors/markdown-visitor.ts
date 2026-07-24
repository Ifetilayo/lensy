import type { RawDocument } from "@terrain/graph";

/**
 * Parse a markdown file to extract title, headings, and content.
 * Uses regex for heading extraction — no tree-sitter-markdown needed for M1.
 */
export function visitMarkdown(
  content: string,
  filePath: string,
  relativePath: string
): RawDocument {
  const lines = content.split("\n");
  const headings: { level: number; text: string; line: number }[] = [];
  let title: string | undefined;

  for (let i = 0; i < lines.length; i++) {
    const match = lines[i].match(/^(#{1,6})\s+(.+)$/);
    if (match) {
      const level = match[1].length;
      const text = match[2].trim();
      headings.push({ level, text, line: i + 1 });

      // First # heading is the title
      if (!title && level === 1) {
        title = text;
      }
    }
  }

  return {
    filePath,
    relativePath,
    title,
    headings,
    content,
    lineCount: lines.length,
  };
}
