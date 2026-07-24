import type { StatsResponse } from "../../api/types";
import type { Theme } from "../../hooks/useTheme";
import { Sun, Moon, Activity, Sparkles } from "lucide-react";
import { SearchBar } from "../search/SearchBar";

interface HeaderProps {
  stats: StatsResponse | null;
  theme: Theme;
  onToggleTheme: () => void;
  onSearchSelect: (nodeId: string) => void;
}

export function Header({ stats, theme, onToggleTheme, onSearchSelect }: HeaderProps) {
  return (
    <header className="h-12 border-b border-divider bg-canvas flex items-center px-5 justify-between shrink-0 z-30 relative">
      {/* Left: logo + project name */}
      <div className="flex items-center gap-2.5">
        <Activity size={15} className="text-ink-faint" />
        <span className="text-[13px] font-semibold text-ink tracking-tight">
          {stats?.snapshot.projectName ?? "Terrain"}
        </span>
      </div>

      {/* Center: search bar + stats */}
      <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-4">
        <SearchBar onSelect={onSearchSelect} />
        {stats && (
          <div className="flex items-center gap-4 text-[11px] text-ink-faint">
            <span>
              <strong className="text-ink-muted font-semibold">
                {stats.fileCount}
              </strong>{" "}
              files
            </span>
            <span className="text-divider">|</span>
            <span>
              <strong className="text-ink-muted font-semibold">
                {stats.nodeCount}
              </strong>{" "}
              nodes
            </span>
            {stats.aiExplanationCount != null && stats.aiExplanationCount > 0 && (
              <>
                <span className="text-divider">|</span>
                <span className="flex items-center gap-1">
                  <Sparkles size={10} className="text-teal-400/70" />
                  <strong className="text-teal-400/80 font-semibold">
                    {stats.aiExplanationCount}
                  </strong>
                  <span className="text-ink-faint">
                    /{stats.nodeCount}
                  </span>
                </span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Right: theme toggle */}
      <button
        onClick={onToggleTheme}
        className="p-1.5 rounded-md text-ink-faint hover:text-ink hover:bg-raised transition-colors duration-150"
        aria-label="Toggle theme"
      >
        {theme === "light" ? <Moon size={15} /> : <Sun size={15} />}
      </button>
    </header>
  );
}
