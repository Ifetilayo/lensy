import { useMemo, useState } from "react";
import type { Node, DocumentResponse } from "../../api/types";
import { ChevronRight, FileText, BookOpen, Sparkles } from "lucide-react";
import { cn } from "../../lib/utils";
import { NODE_COLORS } from "../graph/tree-utils";

interface DocsTreeProps {
  nodes: Node[];
  documents: DocumentResponse[];
  onSelectNode: (nodeId: string) => void;
  onSelectDoc: (doc: DocumentResponse) => void;
  onSelectDir?: (dirPath: string, explanation: string) => void;
  selectedId?: string | null;
}

interface DocTreeDir {
  name: string;
  path: string;
  nodes: Node[];
  docs: DocumentResponse[];
  children: DocTreeDir[];
  /** AI-generated directory explanation (from file nodes in this dir) */
  aiExplanation?: string;
}

export function DocsTree({
  nodes,
  documents,
  onSelectNode,
  onSelectDoc,
  onSelectDir,
  selectedId,
}: DocsTreeProps) {
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(new Set([""]));

  // Build a tree of documented/AI-explained entities + doc files
  const tree = useMemo(() => {
    // Include entities that have documentation OR AI explanations (exclude file nodes from entity list)
    const documentedNodes = nodes.filter(
      (n) => (n.documentation || n.aiExplanation) && n.type !== "file"
    );

    // Collect directory-level AI explanations from file nodes
    const dirExplanations = new Map<string, string>();
    for (const node of nodes) {
      if (node.type === "file" && node.aiExplanation) {
        const parts = node.filePath.split("/");
        parts.pop(); // remove filename
        const dirPath = parts.join("/");
        // Use the first file's explanation for this directory (all files share the same one)
        if (!dirExplanations.has(dirPath)) {
          dirExplanations.set(dirPath, node.aiExplanation);
        }
      }
    }

    // Group by directory
    const dirMap = new Map<string, DocTreeDir>();

    const getOrCreateDir = (dirPath: string): DocTreeDir => {
      if (dirMap.has(dirPath)) return dirMap.get(dirPath)!;

      const parts = dirPath.split("/");
      const dir: DocTreeDir = {
        name: parts[parts.length - 1] || "(root)",
        path: dirPath,
        nodes: [],
        docs: [],
        children: [],
        aiExplanation: dirExplanations.get(dirPath),
      };
      dirMap.set(dirPath, dir);

      // Link to parent
      if (parts.length > 1) {
        const parentPath = parts.slice(0, -1).join("/");
        const parent = getOrCreateDir(parentPath);
        if (!parent.children.some((c) => c.path === dirPath)) {
          parent.children.push(dir);
        }
      }

      return dir;
    };

    // Add documented nodes to their directories
    for (const node of documentedNodes) {
      const parts = node.filePath.split("/");
      parts.pop(); // remove filename
      const dirPath = parts.join("/");
      const dir = getOrCreateDir(dirPath);
      dir.nodes.push(node);
    }

    // Add document files
    for (const doc of documents) {
      const dir = getOrCreateDir(doc.dirPath);
      dir.docs.push(doc);
    }

    // Ensure directories with only AI explanations (no docs or entities) still appear
    for (const [dirPath] of dirExplanations) {
      getOrCreateDir(dirPath);
    }

    // Get top-level dirs (those whose parent isn't in the map)
    const rootDirs: DocTreeDir[] = [];
    for (const dir of dirMap.values()) {
      const parts = dir.path.split("/");
      if (parts.length <= 1) {
        rootDirs.push(dir);
      } else {
        const parentPath = parts.slice(0, -1).join("/");
        if (!dirMap.has(parentPath)) {
          rootDirs.push(dir);
        }
      }
    }

    // Sort
    rootDirs.sort((a, b) => a.path.localeCompare(b.path));
    for (const dir of dirMap.values()) {
      dir.children.sort((a, b) => a.path.localeCompare(b.path));
      dir.nodes.sort((a, b) => a.name.localeCompare(b.name));
    }

    return rootDirs;
  }, [nodes, documents]);

  const totalDocs = useMemo(() => {
    return nodes.filter((n) => (n.documentation || n.aiExplanation) && n.type !== "file").length;
  }, [nodes]);

  const toggleDir = (path: string) => {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(path)) {
        next.delete(path);
      } else {
        next.add(path);
      }
      return next;
    });
  };

  return (
    <div className="h-full flex flex-col bg-canvas border-r border-divider">
      {/* Header */}
      <div className="px-3 py-2.5 border-b border-divider shrink-0">
        <div className="flex items-center gap-2">
          <BookOpen size={13} className="text-ink-faint" />
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
            Docs
          </span>
          <span className="text-[10px] text-ink-faint ml-auto">
            {totalDocs}
          </span>
        </div>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto py-1">
        {tree.length === 0 ? (
          <div className="px-3 py-4 text-[11px] text-ink-faint text-center">
            No documented entities found.
            <br />
            Add JSDoc comments to see them here.
          </div>
        ) : (
          tree.map((dir) => (
            <DirItem
              key={dir.path}
              dir={dir}
              expandedDirs={expandedDirs}
              onToggle={toggleDir}
              onSelectNode={onSelectNode}
              onSelectDoc={onSelectDoc}
              onSelectDir={onSelectDir}
              selectedId={selectedId}
              depth={0}
            />
          ))
        )}
      </div>
    </div>
  );
}

function DirItem({
  dir,
  expandedDirs,
  onToggle,
  onSelectNode,
  onSelectDoc,
  onSelectDir,
  selectedId,
  depth,
}: {
  dir: DocTreeDir;
  expandedDirs: Set<string>;
  onToggle: (path: string) => void;
  onSelectNode: (id: string) => void;
  onSelectDoc: (doc: DocumentResponse) => void;
  onSelectDir?: (dirPath: string, explanation: string) => void;
  selectedId?: string | null;
  depth: number;
}) {
  const isExpanded = expandedDirs.has(dir.path);
  const itemCount = dir.nodes.length + dir.docs.length;
  const hasContent = itemCount > 0 || dir.children.length > 0 || !!dir.aiExplanation;
  const isDirSelected = selectedId === `dir:${dir.path}`;

  if (!hasContent) return null;

  const handleDirClick = () => {
    onToggle(dir.path);
    // Show directory AI explanation in the content panel
    if (dir.aiExplanation && onSelectDir) {
      onSelectDir(dir.path, dir.aiExplanation);
    }
  };

  return (
    <div>
      <button
        onClick={handleDirClick}
        className={cn(
          "w-full flex items-center gap-1.5 px-2 py-1 text-left hover:bg-raised/60 transition-colors",
          "text-[11px]",
          isDirSelected && "bg-raised/80"
        )}
        style={{ paddingLeft: `${depth * 12 + 8}px` }}
      >
        <ChevronRight
          size={11}
          className={cn(
            "shrink-0 text-ink-faint transition-transform duration-150",
            isExpanded && "rotate-90"
          )}
        />
        <span className={cn("truncate font-medium", isDirSelected ? "text-ink" : "text-ink-muted")}>
          {dir.name}/
        </span>
        {dir.aiExplanation && (
          <Sparkles size={9} className="shrink-0 text-teal-400/60" />
        )}
        <span className="text-[10px] text-ink-faint ml-auto shrink-0">
          {itemCount}
        </span>
      </button>

      {isExpanded && (
        <>
          {/* Doc files */}
          {dir.docs.map((doc) => {
            const docId = `doc:${doc.dirPath}/${doc.fileName}`;
            const isSelected = selectedId === docId;
            return (
              <button
                key={docId}
                onClick={() => onSelectDoc(doc)}
                className={cn(
                  "w-full flex items-center gap-1.5 px-2 py-1 text-left transition-colors",
                  "text-[11px]",
                  isSelected
                    ? "bg-raised border-l-2 border-l-blue-500 text-ink"
                    : "hover:bg-raised/60 text-ink-muted"
                )}
                style={{ paddingLeft: `${(depth + 1) * 12 + (isSelected ? 6 : 8)}px` }}
              >
                <FileText size={11} className={cn("shrink-0", isSelected ? "text-blue-500" : "text-ink-faint")} />
                <span className="truncate">{doc.fileName}</span>
              </button>
            );
          })}

          {/* Documented nodes */}
          {dir.nodes.map((node) => {
            const isSelected = selectedId === node.id;
            return (
              <button
                key={node.id}
                onClick={() => onSelectNode(node.id)}
                className={cn(
                  "w-full flex items-center gap-1.5 px-2 py-1 text-left transition-colors",
                  "text-[11px] font-mono",
                  isSelected
                    ? "bg-raised border-l-2 border-l-blue-500 text-ink"
                    : "hover:bg-raised/60 text-ink-muted"
                )}
                style={{ paddingLeft: `${(depth + 1) * 12 + (isSelected ? 6 : 8)}px` }}
              >
                <span
                  className="w-1.5 h-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: NODE_COLORS[node.type] ?? NODE_COLORS.file,
                  }}
                />
                <span className="truncate">{node.name}</span>
              </button>
            );
          })}

          {/* Child directories */}
          {dir.children.map((child) => (
            <DirItem
              key={child.path}
              dir={child}
              expandedDirs={expandedDirs}
              onToggle={onToggle}
              onSelectNode={onSelectNode}
              onSelectDoc={onSelectDoc}
              onSelectDir={onSelectDir}
              selectedId={selectedId}
              depth={depth + 1}
            />
          ))}
        </>
      )}
    </div>
  );
}
