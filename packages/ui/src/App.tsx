import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Panel,
  Group,
  Separator,
  type PanelImperativeHandle,
} from "react-resizable-panels";
import { Header } from "./components/layout/Header";
import { MindMapExplorer } from "./components/graph/MindMapExplorer";
import { NodeDetail } from "./components/detail/NodeDetail";
import { CodePreview } from "./components/detail/CodePreview";
import { DocsTree } from "./components/docs/DocsTree";
import { DocContent } from "./components/docs/DocContent";
import { useGraph } from "./hooks/useGraph";
import { useNode } from "./hooks/useNode";
import { useTheme } from "./hooks/useTheme";
import { useDocs } from "./hooks/useDocs";
import { fetchStats } from "./api/client";
import { buildDirectoryTree } from "./components/graph/tree-utils";
import {
  buildChildrenMap,
  collapseWithDescendants,
} from "./components/graph/mindmap-utils";
import type { StatsResponse, DocumentResponse, Node } from "./api/types";
import { Loader2, X } from "lucide-react";

export function App() {
  const { theme, toggle: toggleTheme } = useTheme();
  const { data: graphData, loading: graphLoading, error: graphError } = useGraph();
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const { node: selectedNode, source, loading: nodeLoading } = useNode(selectedNodeId);
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  // Inspector panel ref for collapse/expand
  const inspectorRef = useRef<PanelImperativeHandle | null>(null);

  // Doc content state — what's shown in the center-top panel
  const [docMode, setDocMode] = useState<"doc" | "node" | "dir">("doc");
  const [activeDoc, setActiveDoc] = useState<DocumentResponse | null>(null);
  const [docViewNode, setDocViewNode] = useState<Node | null>(null);
  const [activeDir, setActiveDir] = useState<{ path: string; explanation: string } | null>(null);
  const [docTreeSelectedId, setDocTreeSelectedId] = useState<string | null>(null);

  // Fetch all docs for the docs tree
  const { docs: allDocs } = useDocs();

  // Set root README as default doc
  useEffect(() => {
    if (allDocs.length > 0 && !activeDoc) {
      const rootReadme = allDocs.find(
        (d) => d.dirPath === "" && d.fileName.toLowerCase() === "readme.md"
      );
      if (rootReadme) {
        setActiveDoc(rootReadme);
        setDocMode("doc");
      }
    }
  }, [allDocs, activeDoc]);

  useEffect(() => {
    fetchStats().then(setStats).catch(console.error);
  }, []);

  // Expand inspector panel when a node is selected
  useEffect(() => {
    if (selectedNodeId) {
      // Use resize() instead of expand() — expand() restores "most recent size"
      // but with defaultSize=0 the panel has no previous size to restore to.
      inspectorRef.current?.resize("25%");
    }
  }, [selectedNodeId]);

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

  const handleSelect = useCallback(
    (nodeId: string) => {
      setSelectedNodeId(nodeId);
      // If the selected node has docs or AI explanation, also show in doc content + highlight in tree
      const node = graphData?.nodes.find((n) => n.id === nodeId);
      if (node && (node.documentation || node.aiExplanation)) {
        setDocViewNode(node);
        setDocMode("node");
        setDocTreeSelectedId(nodeId);
      }
    },
    [graphData]
  );

  const handleDeselect = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  const handleCloseInspector = useCallback(() => {
    setSelectedNodeId(null);
    inspectorRef.current?.collapse();
  }, []);

  // Docs tree: click a documented/AI-explained entity — show docs + expand mind map path
  const handleDocsTreeSelectNode = useCallback(
    (nodeId: string) => {
      setDocTreeSelectedId(nodeId);
      const node = graphData?.nodes.find((n) => n.id === nodeId);
      if (node && (node.documentation || node.aiExplanation)) {
        setDocViewNode(node);
        setDocMode("node");
      }
      setSelectedNodeId(nodeId);
      // Expand the mind map tree path so the node becomes visible
      if (node) {
        const parts = node.filePath.split("/");
        const newExpanded = new Set(expandedIds);
        for (let i = 1; i <= parts.length; i++) {
          newExpanded.add(`dir:${parts.slice(0, i).join("/")}`);
        }
        if (node.parentId) {
          newExpanded.add(node.parentId);
        }
        setExpandedIds(newExpanded);
      }
    },
    [graphData, expandedIds]
  );

  // Docs tree: click a directory with AI explanation
  const handleDocsTreeSelectDir = useCallback(
    (dirPath: string, explanation: string) => {
      setDocTreeSelectedId(`dir:${dirPath}`);
      setActiveDir({ path: dirPath, explanation });
      setDocMode("dir");
    },
    []
  );

  // Docs tree: click a document file (README, etc.)
  const handleDocsTreeSelectDoc = useCallback(
    (doc: DocumentResponse) => {
      setDocTreeSelectedId(`doc:${doc.dirPath}/${doc.fileName}`);
      setActiveDoc(doc);
      setDocMode("doc");
    },
    []
  );

  // Search: navigate to a node — expand mind map + update docs + inspector
  const handleSearchSelect = useCallback(
    (nodeId: string) => {
      setSelectedNodeId(nodeId);
      const node = graphData?.nodes.find((n) => n.id === nodeId);
      if (node) {
        // Expand mind map tree to make the node visible
        const parts = node.filePath.split("/");
        const newExpanded = new Set(expandedIds);
        for (let i = 1; i <= parts.length; i++) {
          newExpanded.add(`dir:${parts.slice(0, i).join("/")}`);
        }
        if (node.parentId) {
          newExpanded.add(node.parentId);
        }
        setExpandedIds(newExpanded);
        // Update doc content if node has documentation or AI explanation
        if (node.documentation || node.aiExplanation) {
          setDocViewNode(node);
          setDocMode("node");
          setDocTreeSelectedId(nodeId);
        }
      }
    },
    [graphData, expandedIds]
  );

  return (
    <div className="h-screen flex flex-col bg-canvas overflow-hidden">
      <Header
        stats={stats}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSearchSelect={handleSearchSelect}
      />

      <div className="flex-1 min-h-0">
        {/* Loading state */}
        {graphLoading && (
          <div className="h-full flex items-center justify-center">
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
          <div className="h-full flex items-center justify-center">
            <div className="text-center max-w-sm space-y-2">
              <p className="text-[13px] text-red-500 dark:text-red-400">
                {graphError}
              </p>
              <p className="text-[12px] text-ink-faint">
                Make sure you've run{" "}
                <code className="font-mono bg-raised px-1.5 py-0.5 rounded text-ink-muted">
                  terrain scan
                </code>{" "}
                and the server is running.
              </p>
            </div>
          </div>
        )}

        {/* Main three-panel layout */}
        {graphData && (
          <Group orientation="horizontal" className="h-full">
            {/* Left panel: Docs Tree */}
            <Panel defaultSize="18%" minSize="10%" maxSize="30%">
              <DocsTree
                nodes={graphData.nodes}
                documents={allDocs}
                onSelectNode={handleDocsTreeSelectNode}
                onSelectDoc={handleDocsTreeSelectDoc}
                onSelectDir={handleDocsTreeSelectDir}
                selectedId={docTreeSelectedId}
              />
            </Panel>

            <Separator />

            {/* Center column: Doc Content + Mind Map */}
            <Panel defaultSize="82%" minSize="40%">
              <Group orientation="vertical" className="h-full">
                {/* Doc content (top) */}
                <Panel defaultSize="35%" minSize="10%" collapsible>
                  <div className="h-full bg-canvas overflow-hidden">
                    <DocContent
                      activeDoc={activeDoc}
                      activeNode={docViewNode}
                      mode={docMode}
                      activeDir={activeDir}
                    />
                  </div>
                </Panel>

                <Separator />

                {/* Mind Map (bottom) */}
                <Panel defaultSize="65%" minSize="20%">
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
                </Panel>
              </Group>
            </Panel>

            <Separator />

            {/* Right panel: Inspector (collapsed by default) */}
            <Panel
              defaultSize="0%"
              minSize="15%"
              maxSize="35%"
              collapsible
              panelRef={inspectorRef}
            >
              <div className="h-full bg-canvas border-l border-divider overflow-y-auto">
                {/* Panel header */}
                <div className="sticky top-0 flex items-center justify-between px-4 py-2.5 border-b border-divider bg-canvas z-10">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
                    Inspector
                  </span>
                  <button
                    onClick={handleCloseInspector}
                    className="p-1 rounded-md text-ink-faint hover:text-ink hover:bg-raised transition-colors duration-150"
                  >
                    <X size={13} />
                  </button>
                </div>

                {/* Inspector content */}
                <div className="p-4">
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
                  ) : (
                    <div className="text-center py-16">
                      <p className="text-[12px] text-ink-faint">
                        Click a node in the mind map to inspect it
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </Panel>
          </Group>
        )}
      </div>
    </div>
  );
}
