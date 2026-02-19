import { useState, useEffect, useCallback, useMemo } from "react";
import { Header } from "./components/layout/Header";
import { Sidebar } from "./components/layout/Sidebar";
import { MindMapExplorer } from "./components/graph/MindMapExplorer";
import { NodeDetail } from "./components/detail/NodeDetail";
import { CodePreview } from "./components/detail/CodePreview";
import { useGraph } from "./hooks/useGraph";
import { useNode } from "./hooks/useNode";
import { useTheme } from "./hooks/useTheme";
import { fetchStats } from "./api/client";
import { buildDirectoryTree } from "./components/graph/tree-utils";
import {
  buildChildrenMap,
  collapseWithDescendants,
} from "./components/graph/mindmap-utils";
import type { StatsResponse } from "./api/types";
import { Loader2 } from "lucide-react";

export function App() {
  const { theme, toggle: toggleTheme } = useTheme();
  const { data: graphData, loading: graphLoading, error: graphError } = useGraph();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const { node: selectedNode, source, loading: nodeLoading } = useNode(selectedNodeId);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetchStats().then(setStats).catch(console.error);
  }, []);

  // Build children map for recursive collapse
  const childrenMap = useMemo(() => {
    if (!graphData) return new Map<string, string[]>();
    const tree = buildDirectoryTree(graphData.nodes);
    return buildChildrenMap(tree, graphData.nodes);
  }, [graphData]);

  const handleToggle = useCallback(
    (id: string) => {
      setExpandedIds((prev) => {
        if (prev.has(id)) {
          // Collapse: also collapse all descendants
          return collapseWithDescendants(id, prev, childrenMap);
        } else {
          const next = new Set(prev);
          next.add(id);
          return next;
        }
      });
    },
    [childrenMap]
  );

  const handleSelect = useCallback((nodeId: string) => {
    setSelectedNodeId(nodeId);
  }, []);

  const handleDeselect = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  return (
    <div className="h-screen flex flex-col bg-canvas overflow-hidden">
      <Header stats={stats} theme={theme} onToggleTheme={toggleTheme} />

      <div className="flex-1 flex min-h-0 relative">
        {/* Loading state */}
        {graphLoading && (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex flex-col items-center gap-3">
              <Loader2
                size={22}
                className="text-ink-faint animate-spin"
                style={{ animationDuration: "0.8s" }}
              />
              <span className="text-[13px] text-ink-faint">
                Loading graph...
              </span>
            </div>
          </div>
        )}

        {/* Error state */}
        {graphError && (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center max-w-sm space-y-2">
              <p className="text-[13px] text-red-500 dark:text-red-400">
                {graphError}
              </p>
              <p className="text-[12px] text-ink-faint">
                Make sure you've run{" "}
                <code className="font-mono bg-raised px-1.5 py-0.5 rounded text-ink-muted">
                  lensy scan
                </code>{" "}
                and the server is running.
              </p>
            </div>
          </div>
        )}

        {/* Mind map explorer */}
        {graphData && (
          <>
            <div className="flex-1 min-w-0">
              <MindMapExplorer
                nodes={graphData.nodes}
                edges={graphData.edges}
                expandedIds={expandedIds}
                selectedNodeId={selectedNodeId}
                onToggle={handleToggle}
                onSelect={handleSelect}
                onDeselect={handleDeselect}
                theme={theme}
              />
            </div>

            {/* Inspector sidebar */}
            <Sidebar
              isOpen={selectedNodeId !== null}
              onClose={() => setSelectedNodeId(null)}
            >
              {nodeLoading ? (
                <div className="flex items-center justify-center py-16">
                  <Loader2
                    size={18}
                    className="text-ink-faint animate-spin"
                    style={{ animationDuration: "0.8s" }}
                  />
                </div>
              ) : selectedNode ? (
                <div className="space-y-6">
                  <NodeDetail node={selectedNode} />
                  {source && (
                    <CodePreview
                      source={source.source}
                      startLine={source.startLine}
                      filePath={selectedNode.filePath}
                      theme={theme}
                    />
                  )}
                </div>
              ) : null}
            </Sidebar>
          </>
        )}
      </div>
    </div>
  );
}
