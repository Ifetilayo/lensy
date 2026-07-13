import { cn } from "../../lib/utils";
import type { Node } from "../../api/types";
import { FileCode, Sparkles } from "lucide-react";
import { DocSection } from "./DocSection";

const typeConfig: Record<
  string,
  { label: string; color: string; bg: string; border: string }
> = {
  function: {
    label: "Function",
    color: "text-blue-600 dark:text-blue-400",
    bg: "bg-blue-50 dark:bg-blue-500/10",
    border: "border-blue-200 dark:border-blue-500/20",
  },
  class: {
    label: "Class",
    color: "text-emerald-600 dark:text-emerald-400",
    bg: "bg-emerald-50 dark:bg-emerald-500/10",
    border: "border-emerald-200 dark:border-emerald-500/20",
  },
  method: {
    label: "Method",
    color: "text-purple-600 dark:text-purple-400",
    bg: "bg-purple-50 dark:bg-purple-500/10",
    border: "border-purple-200 dark:border-purple-500/20",
  },
  file: {
    label: "File",
    color: "text-gray-600 dark:text-zinc-400",
    bg: "bg-gray-50 dark:bg-zinc-500/10",
    border: "border-gray-200 dark:border-zinc-500/20",
  },
  variable: {
    label: "Variable",
    color: "text-amber-600 dark:text-amber-400",
    bg: "bg-amber-50 dark:bg-amber-500/10",
    border: "border-amber-200 dark:border-amber-500/20",
  },
  component: {
    label: "Component",
    color: "text-cyan-600 dark:text-cyan-400",
    bg: "bg-cyan-50 dark:bg-cyan-500/10",
    border: "border-cyan-200 dark:border-cyan-500/20",
  },
};

export function NodeDetail({ node }: { node: Node }) {
  const config = typeConfig[node.type] ?? typeConfig.file;

  return (
    <div className="space-y-4">
      {/* Type badge */}
      <span
        className={cn(
          "inline-block text-[11px] font-semibold px-2.5 py-1 rounded-md border",
          config.bg,
          config.border,
          config.color
        )}
      >
        {config.label}
      </span>

      {/* Name */}
      <h2 className="text-[15px] font-semibold text-ink leading-tight">
        {node.name}
      </h2>

      {/* Signature */}
      {node.signature && (
        <div className="rounded-lg bg-raised border border-divider p-3">
          <code className="text-[13px] font-mono text-ink-muted leading-relaxed whitespace-pre-wrap">
            {node.signature}
          </code>
        </div>
      )}

      {/* File location */}
      {node.type !== "file" && (
        <div className="flex items-center gap-2 text-[13px]">
          <FileCode size={14} className="text-ink-faint shrink-0" />
          <span className="font-mono text-ink-muted truncate">
            {node.filePath}
          </span>
          <span className="text-ink-faint shrink-0">
            {node.startLine === node.endLine
              ? `L${node.startLine}`
              : `L${node.startLine}\u2013${node.endLine}`}
          </span>
        </div>
      )}

      {/* File info (for file nodes) */}
      {node.type === "file" && (
        <div className="flex items-center gap-2 text-[13px]">
          <FileCode size={14} className="text-ink-faint shrink-0" />
          <span className="font-mono text-ink-muted truncate">
            {node.filePath}
          </span>
          <span className="text-ink-faint shrink-0">
            {node.endLine} lines
          </span>
        </div>
      )}

      {/* Tags */}
      {node.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {node.tags.map((tag) => (
            <span
              key={tag}
              className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-raised text-ink-faint border border-divider"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Documentation */}
      {node.documentation && (
        <div className="pt-2 border-t border-divider">
          <DocSection documentation={node.documentation} />
        </div>
      )}

      {/* AI Explanation */}
      {node.aiExplanation && (
        <div className="pt-2 border-t border-divider">
          <div className="flex items-center gap-1.5 mb-1.5">
            <Sparkles size={12} className="text-teal-400" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-teal-400/80">
              AI Explanation
            </span>
          </div>
          <p className="text-[13px] text-ink-muted leading-relaxed">
            {node.aiExplanation}
          </p>
        </div>
      )}
    </div>
  );
}
