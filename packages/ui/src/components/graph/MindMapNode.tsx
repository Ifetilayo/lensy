import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import { ChevronRight, Folder, FileText } from "lucide-react";
import { cn } from "../../lib/utils";
import { NODE_COLORS } from "./tree-utils";
import type { MindMapNodeData } from "./mindmap-utils";

// ─── Type prefixes (same as TreeNode) ───────────────────────────────

function getPrefix(type: string): string {
  switch (type) {
    case "function":
      return "fn";
    case "class":
      return "class";
    case "component":
      return "component";
    case "variable":
      return "let";
    default:
      return "";
  }
}

// ─── Custom node component ──────────────────────────────────────────

function MindMapNodeInner({ data }: NodeProps) {
  const {
    label,
    nodeType,
    isExpanded,
    isExpandable,
    isSelected,
    subtitle,
  } = data as unknown as MindMapNodeData;

  const color = NODE_COLORS[nodeType] ?? NODE_COLORS.file;
  const isDir = nodeType === "directory";
  const isFile = nodeType === "file";
  const prefix = getPrefix(nodeType);

  return (
    <>
      {/* Target handle (left side — incoming edge from parent) */}
      <Handle
        type="target"
        position={Position.Left}
        className="!w-0 !h-0 !border-0 !bg-transparent !min-w-0 !min-h-0"
      />

      {/* Node body */}
      <div
        className={cn(
          "flex items-center gap-2 px-3 rounded-lg",
          "border transition-all duration-150 cursor-pointer select-none",
          "min-w-[100px] max-w-[220px]",
          "bg-canvas hover:bg-raised/80",
          subtitle ? "py-1.5" : "py-2",
          isSelected
            ? "border-current shadow-sm ring-1 ring-current/20"
            : "border-divider hover:border-ink-faint/40"
        )}
        style={{
          borderLeftWidth: isDir || isFile ? undefined : "3px",
          borderLeftColor: isDir || isFile ? undefined : color,
          ...(isSelected ? { borderColor: color, color } : {}),
        }}
      >
        {/* Expand chevron */}
        {isExpandable ? (
          <ChevronRight
            size={13}
            className={cn(
              "shrink-0 text-ink-faint transition-transform duration-200",
              isExpanded && "rotate-90"
            )}
          />
        ) : (
          <span className="w-[13px] shrink-0" />
        )}

        {/* Type icon */}
        {isDir ? (
          <Folder size={13} className="shrink-0 text-ink-faint" />
        ) : isFile ? (
          <FileText size={13} className="shrink-0 text-ink-faint" />
        ) : (
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: color }}
          />
        )}

        {/* Label + subtitle */}
        <div className="min-w-0 flex-1">
          <span
            className={cn(
              "truncate text-[12px] leading-tight block",
              isDir
                ? "font-medium text-ink"
                : "font-mono text-ink-muted"
            )}
          >
            {prefix && (
              <span className="text-ink-faint mr-1">{prefix}</span>
            )}
            {label}
          </span>
          {subtitle && !isDir && !isFile && (
            <span className="block text-[10px] text-ink-faint truncate leading-tight mt-0.5">
              {subtitle}
            </span>
          )}
        </div>
      </div>

      {/* Source handle (right side — outgoing edge to children) */}
      <Handle
        type="source"
        position={Position.Right}
        className="!w-0 !h-0 !border-0 !bg-transparent !min-w-0 !min-h-0"
      />
    </>
  );
}

export const MindMapNode = memo(MindMapNodeInner);
