import type { Documentation, DocParam } from "@terrain/graph";

/**
 * Parse a JSDoc comment block into structured Documentation.
 * Handles standard JSDoc tags: @param, @returns, @throws, @deprecated,
 * @example, @see, @description.
 *
 * Uses regex rather than tree-sitter-jsdoc — the TS grammar already
 * delivers full comment text, and JSDoc tags follow predictable patterns.
 */
export function parseJSDoc(commentText: string): Documentation {
  // Strip /** and */ delimiters, normalize * prefix per line
  const lines = stripDelimiters(commentText);
  const joined = lines.join("\n");

  const summary = extractSummary(lines);
  const params = extractParams(joined);
  const returns = extractTag(joined, "returns") ?? extractTag(joined, "return");
  const throws = extractAllTags(joined, "throws").concat(
    extractAllTags(joined, "throw")
  );
  const deprecated = extractTag(joined, "deprecated");
  const examples = extractExamples(joined);
  const see = extractAllTags(joined, "see");

  const doc: Documentation = { raw: commentText };

  if (summary) doc.summary = summary;
  if (params.length > 0) doc.params = params;
  if (returns) doc.returns = returns;
  if (throws.length > 0) doc.throws = throws;
  if (deprecated !== undefined) doc.deprecated = deprecated || "Deprecated";
  if (examples.length > 0) doc.examples = examples;
  if (see.length > 0) doc.see = see;

  return doc;
}

/**
 * Parse inline // comments above a declaration into a list of comment strings.
 */
export function parseInlineComments(commentTexts: string[]): string[] {
  return commentTexts.map((text) =>
    text.replace(/^\/\/\s?/, "").trim()
  ).filter(Boolean);
}

// ── Helpers ──────────────────────────────────────────────────────────

function stripDelimiters(text: string): string[] {
  return text
    .replace(/^\/\*\*\s*/, "") // remove opening /**
    .replace(/\s*\*\/$/, "")   // remove closing */
    .split("\n")
    .map((line) => line.replace(/^\s*\*\s?/, "")); // remove leading " * "
}

function extractSummary(lines: string[]): string | undefined {
  const summaryLines: string[] = [];

  for (const line of lines) {
    // Stop at first @tag (but not inside inline code)
    if (/^\s*@\w/.test(line)) break;
    summaryLines.push(line);
  }

  const summary = summaryLines.join(" ").trim();
  return summary || undefined;
}

function extractParams(text: string): DocParam[] {
  const params: DocParam[] = [];
  // Match @param {type} name - description (all parts optional except name)
  const paramRegex =
    /@param\s+(?:\{([^}]*)\}\s+)?(\[?[\w.]+\]?)\s*(?:-\s*)?([\s\S]*?)(?=@\w|$)/g;

  let match: RegExpExecArray | null;
  while ((match = paramRegex.exec(text)) !== null) {
    const type = match[1]?.trim();
    let name = match[2].trim();
    const description = match[3]?.trim().replace(/\n\s*/g, " ") || undefined;

    // Handle [optionalParam] bracket syntax
    let optional = false;
    if (name.startsWith("[") && name.endsWith("]")) {
      optional = true;
      name = name.slice(1, -1);
    }

    params.push({
      name,
      ...(type ? { type } : {}),
      ...(description ? { description } : {}),
      ...(optional ? { optional } : {}),
    });
  }

  return params;
}

function extractTag(text: string, tag: string): string | undefined {
  const regex = new RegExp(
    `@${tag}\\s+(?:\\{[^}]*\\}\\s+)?([\\s\\S]*?)(?=@\\w|$)`
  );
  const match = regex.exec(text);
  if (!match) return undefined;
  return match[1].trim().replace(/\n\s*/g, " ") || undefined;
}

function extractAllTags(text: string, tag: string): string[] {
  const results: string[] = [];
  const regex = new RegExp(
    `@${tag}\\s+(?:\\{[^}]*\\}\\s+)?([\\s\\S]*?)(?=@\\w|$)`,
    "g"
  );

  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const value = match[1].trim().replace(/\n\s*/g, " ");
    if (value) results.push(value);
  }

  return results;
}

function extractExamples(text: string): string[] {
  const examples: string[] = [];
  const regex = /@example\s+([\s\S]*?)(?=@\w|$)/g;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const example = match[1].trim();
    if (example) examples.push(example);
  }

  return examples;
}
