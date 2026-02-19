import { useMemo } from "react";
import type { Node } from "../../api/types";
import { TreeNode } from "./TreeNode";
import {
  buildDirectoryTree,
  getMethodChildren,
  hasEntityChildren,
  dirId,
  type DirTreeNode,
  type FileTreeNode,
  type TreeItem,
} from "./tree-utils";

interface TreeExplorerProps {
  nodes: Node[];
  expandedIds: Set<string>;
  selectedNodeId: string | null;
  onToggle: (id: string) => void;
  onSelect: (nodeId: string) => void;
}

export function TreeExplorer({
  nodes,
  expandedIds,
  selectedNodeId,
  onToggle,
  onSelect,
}: TreeExplorerProps) {
  const tree = useMemo(() => buildDirectoryTree(nodes), [nodes]);

  return (
    <div className="h-full overflow-y-auto py-2">
      {tree.map((item) => (
        <TreeItemRenderer
          key={item.path}
          item={item}
          depth={0}
          allNodes={nodes}
          expandedIds={expandedIds}
          selectedNodeId={selectedNodeId}
          onToggle={onToggle}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
}

// ─── Recursive renderer ─────────────────────────────────────────────

interface TreeItemRendererProps {
  item: TreeItem;
  depth: number;
  allNodes: Node[];
  expandedIds: Set<string>;
  selectedNodeId: string | null;
  onToggle: (id: string) => void;
  onSelect: (nodeId: string) => void;
}

function TreeItemRenderer({
  item,
  depth,
  allNodes,
  expandedIds,
  selectedNodeId,
  onToggle,
  onSelect,
}: TreeItemRendererProps) {
  if (item.kind === "directory") {
    return (
      <DirRenderer
        dir={item}
        depth={depth}
        allNodes={allNodes}
        expandedIds={expandedIds}
        selectedNodeId={selectedNodeId}
        onToggle={onToggle}
        onSelect={onSelect}
      />
    );
  }
  return (
    <FileRenderer
      file={item}
      depth={depth}
      allNodes={allNodes}
      expandedIds={expandedIds}
      selectedNodeId={selectedNodeId}
      onToggle={onToggle}
      onSelect={onSelect}
    />
  );
}

// ─── Directory node ─────────────────────────────────────────────────

function DirRenderer({
  dir,
  depth,
  allNodes,
  expandedIds,
  selectedNodeId,
  onToggle,
  onSelect,
}: {
  dir: DirTreeNode;
  depth: number;
  allNodes: Node[];
  expandedIds: Set<string>;
  selectedNodeId: string | null;
  onToggle: (id: string) => void;
  onSelect: (nodeId: string) => void;
}) {
  const id = dirId(dir.path);
  const isExpanded = expandedIds.has(id);

  return (
    <div>
      <TreeNode
        name={dir.name}
        type="directory"
        depth={depth}
        isExpanded={isExpanded}
        isExpandable={true}
        isSelected={false}
        onClick={() => onToggle(id)}
      />
      <div
        className="grid transition-[grid-template-rows] duration-200 ease-out"
        style={{ gridTemplateRows: isExpanded ? "1fr" : "0fr" }}
      >
        <div className="overflow-hidden">
          {dir.children.map((child) => (
            <TreeItemRenderer
              key={child.kind === "directory" ? child.path : child.node.id}
              item={child}
              depth={depth + 1}
              allNodes={allNodes}
              expandedIds={expandedIds}
              selectedNodeId={selectedNodeId}
              onToggle={onToggle}
              onSelect={onSelect}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── File node ──────────────────────────────────────────────────────

function FileRenderer({
  file,
  depth,
  allNodes,
  expandedIds,
  selectedNodeId,
  onToggle,
  onSelect,
}: {
  file: FileTreeNode;
  depth: number;
  allNodes: Node[];
  expandedIds: Set<string>;
  selectedNodeId: string | null;
  onToggle: (id: string) => void;
  onSelect: (nodeId: string) => void;
}) {
  const nodeId = file.node.id;
  const isExpanded = expandedIds.has(nodeId);
  const isExpandable = file.children.length > 0;
  const isSelected = selectedNodeId === nodeId;

  function handleClick() {
    if (isExpandable) {
      onToggle(nodeId);
    } else {
      onSelect(nodeId);
    }
  }

  return (
    <div>
      <div className="relative">
        <TreeNode
          name={file.node.name}
          type="file"
          depth={depth}
          isExpanded={isExpanded}
          isExpandable={isExpandable}
          isSelected={isSelected}
          onClick={handleClick}
        />
      </div>
      {isExpandable && (
        <div
          className="grid transition-[grid-template-rows] duration-200 ease-out"
          style={{ gridTemplateRows: isExpanded ? "1fr" : "0fr" }}
        >
          <div className="overflow-hidden">
            {file.children.map((entity) => (
              <EntityRenderer
                key={entity.id}
                entity={entity}
                depth={depth + 1}
                allNodes={allNodes}
                expandedIds={expandedIds}
                selectedNodeId={selectedNodeId}
                onToggle={onToggle}
                onSelect={onSelect}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Entity node (function/class/component/variable) ────────────────

function EntityRenderer({
  entity,
  depth,
  allNodes,
  expandedIds,
  selectedNodeId,
  onToggle,
  onSelect,
}: {
  entity: Node;
  depth: number;
  allNodes: Node[];
  expandedIds: Set<string>;
  selectedNodeId: string | null;
  onToggle: (id: string) => void;
  onSelect: (nodeId: string) => void;
}) {
  const isExpandable = hasEntityChildren(entity.id, allNodes);
  const isExpanded = expandedIds.has(entity.id);
  const isSelected = selectedNodeId === entity.id;

  function handleClick() {
    if (isExpandable) {
      onToggle(entity.id);
    }
    // Always select (even expandable ones like classes)
    onSelect(entity.id);
  }

  const methods = isExpandable ? getMethodChildren(entity.id, allNodes) : [];

  return (
    <div>
      <div className="relative">
        <TreeNode
          name={entity.name}
          type={entity.type}
          depth={depth}
          isExpanded={isExpanded}
          isExpandable={isExpandable}
          isSelected={isSelected}
          onClick={handleClick}
        />
      </div>
      {isExpandable && (
        <div
          className="grid transition-[grid-template-rows] duration-200 ease-out"
          style={{ gridTemplateRows: isExpanded ? "1fr" : "0fr" }}
        >
          <div className="overflow-hidden">
            {methods.map((method) => (
              <div key={method.id} className="relative">
                <TreeNode
                  name={method.name}
                  type="method"
                  depth={depth + 1}
                  isExpanded={false}
                  isExpandable={false}
                  isSelected={selectedNodeId === method.id}
                  onClick={() => onSelect(method.id)}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
