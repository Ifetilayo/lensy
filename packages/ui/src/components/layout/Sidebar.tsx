import { cn } from "../../lib/utils";
import { X } from "lucide-react";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export function Sidebar({ isOpen, onClose, children }: SidebarProps) {
  return (
    <>
      {/* Scrim — click to close */}
      <div
        className={cn(
          "absolute inset-0 z-10 transition-opacity duration-300",
          isOpen
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        )}
        onClick={onClose}
        style={{ background: "rgba(0,0,0,0.06)" }}
      />

      {/* Panel */}
      <div
        className={cn(
          "absolute top-0 right-0 bottom-0 w-[400px] bg-canvas border-l border-divider z-20",
          "transform transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)]",
          "overflow-y-auto",
          isOpen ? "translate-x-0" : "translate-x-full"
        )}
      >
        {/* Panel header */}
        <div className="sticky top-0 flex items-center justify-between px-5 py-3 border-b border-divider bg-canvas z-10">
          <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
            Inspector
          </span>
          <button
            onClick={onClose}
            className="p-1 rounded-md text-ink-faint hover:text-ink hover:bg-raised transition-colors duration-150"
          >
            <X size={14} />
          </button>
        </div>

        {/* Content */}
        <div className="p-5">{children}</div>
      </div>
    </>
  );
}
