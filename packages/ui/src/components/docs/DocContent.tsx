import type { Node, DocumentResponse, Documentation } from "../../api/types";
import { DocSection } from "../detail/DocSection";
import { FileText, BookOpen } from "lucide-react";

interface DocContentProps {
  /** Currently viewed document file (README etc.) */
  activeDoc?: DocumentResponse | null;
  /** Currently viewed entity's documentation */
  activeNode?: Node | null;
  /** Which view mode: "doc" for README, "node" for entity JSDoc */
  mode: "doc" | "node";
}

export function DocContent({ activeDoc, activeNode, mode }: DocContentProps) {
  // Show entity documentation
  if (mode === "node" && activeNode?.documentation) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-[11px] text-ink-faint">
            <BookOpen size={12} />
            <span className="font-mono">{activeNode.name}</span>
          </div>
          <DocSection documentation={activeNode.documentation} />
        </div>
      </div>
    );
  }

  // Show markdown document
  if (activeDoc) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-[11px] text-ink-faint">
            <FileText size={12} />
            <span>{activeDoc.fileName}</span>
          </div>
          <SimpleMarkdown content={activeDoc.content} />
        </div>
      </div>
    );
  }

  // Empty state
  return (
    <div className="h-full flex items-center justify-center">
      <div className="text-center space-y-2">
        <BookOpen size={20} className="text-ink-faint mx-auto" />
        <p className="text-[12px] text-ink-faint">
          Select a documented entity or README to view
        </p>
      </div>
    </div>
  );
}

/**
 * Simple markdown renderer — handles headings, paragraphs, code blocks, lists.
 * Intentionally minimal for M1 — no full markdown parser dependency.
 */
function SimpleMarkdown({ content }: { content: string }) {
  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Code block
    if (line.startsWith("```")) {
      const codeLines: string[] = [];
      i++; // skip opening ```
      while (i < lines.length && !lines[i].startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      elements.push(
        <pre
          key={elements.length}
          className="text-[11px] font-mono p-3 rounded-lg bg-raised border border-divider text-ink-muted overflow-x-auto whitespace-pre"
        >
          {codeLines.join("\n")}
        </pre>
      );
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2];
      const sizes: Record<number, string> = {
        1: "text-[16px] font-bold",
        2: "text-[14px] font-semibold",
        3: "text-[13px] font-semibold",
        4: "text-[12px] font-semibold",
        5: "text-[12px] font-medium",
        6: "text-[11px] font-medium",
      };
      elements.push(
        <div
          key={elements.length}
          className={`${sizes[level] ?? sizes[3]} text-ink mt-3 first:mt-0`}
        >
          {text}
        </div>
      );
      i++;
      continue;
    }

    // List item
    if (/^\s*[-*+]\s+/.test(line)) {
      const listItems: string[] = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        listItems.push(lines[i].replace(/^\s*[-*+]\s+/, ""));
        i++;
      }
      elements.push(
        <ul key={elements.length} className="list-disc list-inside space-y-0.5 text-[12px] text-ink-muted">
          {listItems.map((item, j) => (
            <li key={j}>{item}</li>
          ))}
        </ul>
      );
      continue;
    }

    // Empty line
    if (line.trim() === "") {
      i++;
      continue;
    }

    // Paragraph — collect consecutive non-special lines
    const paraLines: string[] = [line];
    i++;
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].startsWith("#") &&
      !lines[i].startsWith("```") &&
      !/^\s*[-*+]\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i]);
      i++;
    }

    elements.push(
      <p key={elements.length} className="text-[12px] text-ink-muted leading-relaxed">
        {paraLines.join(" ")}
      </p>
    );
  }

  return <div className="space-y-2">{elements}</div>;
}
