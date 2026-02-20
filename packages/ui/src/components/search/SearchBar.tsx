import { useState, useRef, useEffect, useCallback } from "react";
import { Search, X } from "lucide-react";
import { cn } from "../../lib/utils";
import { useSearch } from "../../hooks/useSearch";
import { NODE_COLORS } from "../graph/tree-utils";

interface SearchBarProps {
  onSelect: (nodeId: string) => void;
}

export function SearchBar({ onSelect }: SearchBarProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { results, loading } = useSearch(query);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as HTMLElement) &&
        inputRef.current &&
        !inputRef.current.contains(e.target as HTMLElement)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // Reset highlight when results change
  useEffect(() => {
    setHighlightIndex(0);
  }, [results]);

  const handleSelect = useCallback(
    (nodeId: string) => {
      onSelect(nodeId);
      setIsOpen(false);
      setQuery("");
    },
    [onSelect]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || results.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((prev) => Math.min(prev + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      handleSelect(results[highlightIndex].id);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  return (
    <div className="relative">
      {/* Input */}
      <div className="flex items-center gap-2 bg-raised border border-divider rounded-md px-2.5 py-1 w-[240px] focus-within:ring-1 focus-within:ring-blue-500/40 focus-within:border-blue-500/40">
        <Search size={12} className="text-ink-faint shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => query.trim() && setIsOpen(true)}
          onKeyDown={handleKeyDown}
          placeholder="Search nodes..."
          className="bg-transparent text-[12px] text-ink placeholder:text-ink-faint outline-none flex-1 min-w-0"
        />
        {query && (
          <button
            onClick={() => {
              setQuery("");
              setIsOpen(false);
            }}
            className="text-ink-faint hover:text-ink"
          >
            <X size={11} />
          </button>
        )}
      </div>

      {/* Dropdown */}
      {isOpen && query.trim() && (
        <div
          ref={dropdownRef}
          className="absolute top-full mt-1 left-0 w-[320px] max-h-[300px] overflow-y-auto bg-canvas border border-divider rounded-lg shadow-lg z-50"
        >
          {loading && results.length === 0 ? (
            <div className="px-3 py-2.5 text-[11px] text-ink-faint">
              Searching...
            </div>
          ) : results.length === 0 ? (
            <div className="px-3 py-2.5 text-[11px] text-ink-faint">
              No results for "{query}"
            </div>
          ) : (
            results.map((node, index) => (
              <button
                key={node.id}
                onClick={() => handleSelect(node.id)}
                className={cn(
                  "w-full flex items-center gap-2 px-3 py-1.5 text-left transition-colors",
                  index === highlightIndex
                    ? "bg-raised"
                    : "hover:bg-raised/60"
                )}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{
                    backgroundColor:
                      NODE_COLORS[node.type] ?? NODE_COLORS.file,
                  }}
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-mono text-ink truncate">
                    {node.name}
                  </div>
                  <div className="text-[10px] text-ink-faint truncate">
                    {node.filePath}
                  </div>
                </div>
                <span className="text-[10px] text-ink-faint shrink-0">
                  {node.type}
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
