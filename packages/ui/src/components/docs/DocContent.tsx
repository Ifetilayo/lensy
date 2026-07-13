import type { Node, DocumentResponse } from "../../api/types";
import { DocSection } from "../detail/DocSection";
import { FileText, BookOpen, FolderOpen, Sparkles, Loader2, AlertCircle } from "lucide-react";
import { useAiExplanation } from "../../hooks/useAiExplanation";

interface DocContentProps {
  /** Currently viewed document file (README etc.) */
  activeDoc?: DocumentResponse | null;
  /** Currently viewed entity's documentation */
  activeNode?: Node | null;
  /** Which view mode: "doc" for README, "node" for entity JSDoc, "dir" for directory overview */
  mode: "doc" | "node" | "dir";
  /** Directory info (when mode === "dir") */
  activeDir?: { path: string; explanation: string } | null;
}

export function DocContent({ activeDoc, activeNode, mode, activeDir }: DocContentProps) {
  // Show directory overview with AI explanation
  if (mode === "dir" && activeDir) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-[11px] text-ink-faint">
            <FolderOpen size={12} />
            <span className="font-mono">{activeDir.path || "(root)"}/</span>
          </div>
          <div className="rounded-lg border border-teal-500/15 bg-teal-500/[0.04] p-3 space-y-1.5">
            <div className="flex items-center gap-1.5">
              <Sparkles size={10} className="text-teal-400" />
              <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-teal-400/80">
                Directory Overview
              </span>
            </div>
            <p className="text-[12px] text-ink-muted leading-relaxed whitespace-pre-wrap">
              {activeDir.explanation}
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Show entity documentation (JSDoc + AI explanation)
  if (mode === "node" && activeNode) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="p-4 space-y-3">
          <div className="flex items-center gap-2 text-[11px] text-ink-faint">
            <BookOpen size={12} />
            <span className="font-mono">{activeNode.name}</span>
          </div>
          {activeNode.documentation && (
            <DocSection documentation={activeNode.documentation} />
          )}
          <AiExplanationBlock node={activeNode} />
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
 * AI Explanation block — shows inline within the entity documentation panel.
 * Three states: cached/ready (immediate display), idle (generate button), loading (spinner).
 */
function AiExplanationBlock({ node }: { node: Node }) {
  const { state, explanation, error, generate } = useAiExplanation(node.id);

  // If the node already has an explanation baked into the db, show it directly
  const displayText = node.aiExplanation ?? explanation;

  if (displayText) {
    return (
      <div className="rounded-lg border border-teal-500/15 bg-teal-500/[0.04] p-3 space-y-1.5">
        <div className="flex items-center gap-1.5">
          <Sparkles size={10} className="text-teal-400" />
          <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-teal-400/80">
            AI Explanation
          </span>
        </div>
        <p className="text-[12px] text-ink-muted leading-relaxed whitespace-pre-wrap">
          {displayText}
        </p>
      </div>
    );
  }

  if (state === "loading") {
    return (
      <div className="rounded-lg border border-divider bg-raised/50 p-3 flex items-center gap-2">
        <Loader2 size={11} className="text-ink-faint animate-spin" />
        <span className="text-[11px] text-ink-faint">
          Generating explanation...
        </span>
      </div>
    );
  }

  if (state === "error") {
    return (
      <div className="rounded-lg border border-red-500/15 bg-red-500/[0.04] p-3 space-y-2">
        <div className="flex items-center gap-1.5">
          <AlertCircle size={10} className="text-red-400" />
          <span className="text-[11px] text-red-400/80">{error}</span>
        </div>
        <button
          onClick={generate}
          className="text-[10px] text-ink-faint hover:text-ink transition-colors duration-150"
        >
          Try again
        </button>
      </div>
    );
  }

  // Idle — show generate button
  return (
    <button
      onClick={generate}
      className="group flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-divider hover:border-teal-500/25 bg-transparent hover:bg-teal-500/[0.04] text-ink-faint hover:text-teal-400 transition-all duration-150 cursor-pointer"
    >
      <Sparkles size={10} className="opacity-60 group-hover:opacity-100 transition-opacity" />
      <span className="text-[11px]">Explain with AI</span>
    </button>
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
