import { ChevronRight, Folder, FileText } from "lucide-react";
import { cn } from "../../lib/utils";
import { NODE_COLORS } from "./tree-utils";

interface TreeNodeProps {
  name: string;
  type: string; // "directory" | "file" | "function" | "class" | "method" | "variable" | "component"
  depth: number;
  isExpanded: boolean;
  isExpandable: boolean;
  isSelected: boolean;
  onClick: () => void;
}

export function TreeNode({
  name,
  type,
  depth,
  isExpanded,
  isExpandable,
  isSelected,
  onClick,
}: TreeNodeProps) {
  const color = NODE_COLORS[type] ?? NODE_COLORS.file;
  const isDir = type === "directory";
  const isFile = type === "file";
  const isMethod = type === "method";

  // Prefix for entity display names
  const prefix = getPrefix(type);

  return (
    <button
      onClick={onClick}
      className={cn(
        "w-full flex items-center gap-2 py-[5px] pr-3 text-left",
        "transition-colors duration-100 cursor-pointer",
        "hover:bg-raised/70",
        isSelected && "bg-raised"
      )}
      style={{ paddingLeft: `${12 + depth * 20}px` }}
    >
      {/* Expand chevron or spacer */}
      {isExpandable ? (
        <ChevronRight
          size={14}
          className={cn(
            "shrink-0 text-ink-faint transition-transform duration-200",
            isExpanded && "rotate-90"
          )}
        />
      ) : (
        <span className="w-[14px] shrink-0" />
      )}

      {/* Type indicator */}
      {isDir ? (
        <Folder size={14} className="shrink-0 text-ink-faint" />
      ) : isFile ? (
        <FileText size={14} className="shrink-0 text-ink-faint" />
      ) : (
        <span
          className="w-2 h-2 rounded-full shrink-0"
          style={{ backgroundColor: color }}
        />
      )}

      {/* Name */}
      <span
        className={cn(
          "text-[13px] truncate",
          isDir
            ? "font-medium text-ink"
            : isFile
              ? "font-mono text-[12px] text-ink-muted"
              : "font-mono text-[12px] text-ink-muted"
        )}
      >
        {prefix && (
          <span className="text-ink-faint mr-1">{prefix}</span>
        )}
        {isMethod ? `.${name}` : name}
        {isDir && "/"}
      </span>

      {/* Selected indicator */}
      {isSelected && (
        <span
          className="absolute left-0 top-0 bottom-0 w-[3px] rounded-r"
          style={{ backgroundColor: color }}
        />
      )}
    </button>
  );
}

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
