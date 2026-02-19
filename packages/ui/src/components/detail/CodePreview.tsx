import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { oneDark } from "@codemirror/theme-one-dark";
import { EditorView } from "@codemirror/view";
import type { Theme } from "../../hooks/useTheme";

// Light theme — clean, minimal
const lightTheme = EditorView.theme({
  "&": {
    backgroundColor: "#fafafa",
    color: "#1f2937",
  },
  ".cm-gutters": {
    backgroundColor: "#fafafa",
    color: "#9ca3af",
    borderRight: "1px solid #e5e7eb",
  },
  ".cm-line": {
    padding: "0 4px",
  },
});

interface CodePreviewProps {
  source: string;
  startLine: number;
  filePath: string;
  theme: Theme;
}

export function CodePreview({
  source,
  startLine,
  filePath,
  theme,
}: CodePreviewProps) {
  const isTypeScript = filePath.endsWith(".ts") || filePath.endsWith(".tsx");
  const isJsx = filePath.endsWith(".tsx") || filePath.endsWith(".jsx");

  // For file nodes, truncate to first 50 lines as a preview
  const lines = source.split("\n");
  const isTruncated = startLine === 1 && lines.length > 50;
  const displaySource = isTruncated ? lines.slice(0, 50).join("\n") : source;

  return (
    <div className="space-y-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-ink-faint">
        Source
      </h3>
      <div className="rounded-lg overflow-hidden border border-divider">
        <CodeMirror
          value={displaySource}
          extensions={[javascript({ typescript: isTypeScript, jsx: isJsx })]}
          theme={theme === "dark" ? oneDark : lightTheme}
          readOnly
          basicSetup={{
            lineNumbers: true,
            foldGutter: false,
            highlightActiveLine: false,
            highlightSelectionMatches: false,
          }}
        />
      </div>
      <p className="text-[11px] text-ink-faint font-mono">
        {isTruncated
          ? `Lines 1\u201350 of ${lines.length}`
          : `Lines ${startLine}\u2013${startLine + lines.length - 1}`}
      </p>
    </div>
  );
}
