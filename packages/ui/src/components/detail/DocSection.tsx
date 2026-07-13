import type { Documentation } from "../../api/types";
import { AlertTriangle, BookOpen } from "lucide-react";

interface DocSectionProps {
  documentation: Documentation;
}

export function DocSection({ documentation }: DocSectionProps) {
  return (
    <div className="space-y-3">
      {/* Deprecation warning */}
      {documentation.deprecated && (
        <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20">
          <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />
          <span className="text-[12px] text-amber-700 dark:text-amber-400">
            <strong>Deprecated:</strong> {documentation.deprecated}
          </span>
        </div>
      )}

      {/* Summary */}
      {documentation.summary && (
        <p className="text-[13px] text-ink-muted leading-relaxed">
          {documentation.summary}
        </p>
      )}

      {/* Parameters */}
      {documentation.params && documentation.params.length > 0 && (
        <div className="space-y-1.5">
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
            Parameters
          </h4>
          <div className="rounded-lg border border-divider overflow-hidden">
            <table className="w-full text-[12px]">
              <tbody>
                {documentation.params.map((param) => (
                  <tr key={param.name} className="border-b border-divider last:border-0">
                    <td className="px-2.5 py-1.5 font-mono text-ink whitespace-nowrap align-top">
                      {param.name}
                      {param.optional && (
                        <span className="text-ink-faint ml-0.5">?</span>
                      )}
                    </td>
                    {param.type && (
                      <td className="px-2.5 py-1.5 font-mono text-blue-500 dark:text-blue-400 whitespace-nowrap align-top">
                        {param.type}
                      </td>
                    )}
                    <td className="px-2.5 py-1.5 text-ink-muted">
                      {param.description ?? ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Returns */}
      {documentation.returns && (
        <div className="space-y-1">
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
            Returns
          </h4>
          <p className="text-[12px] text-ink-muted font-mono">
            {documentation.returns}
          </p>
        </div>
      )}

      {/* Throws */}
      {documentation.throws && documentation.throws.length > 0 && (
        <div className="space-y-1">
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
            Throws
          </h4>
          <ul className="space-y-0.5">
            {documentation.throws.map((t, i) => (
              <li key={i} className="text-[12px] text-ink-muted">
                {t}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Examples */}
      {documentation.examples && documentation.examples.length > 0 && (
        <div className="space-y-1.5">
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
            Examples
          </h4>
          {documentation.examples.map((example, i) => (
            <pre
              key={i}
              className="text-[11px] font-mono p-2.5 rounded-lg bg-raised border border-divider text-ink-muted overflow-x-auto whitespace-pre-wrap"
            >
              {example}
            </pre>
          ))}
        </div>
      )}

      {/* See also */}
      {documentation.see && documentation.see.length > 0 && (
        <div className="space-y-1">
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint flex items-center gap-1.5">
            <BookOpen size={11} />
            See Also
          </h4>
          <ul className="space-y-0.5">
            {documentation.see.map((s, i) => (
              <li key={i} className="text-[12px] text-ink-muted">
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Inline comments */}
      {documentation.inlineComments && documentation.inlineComments.length > 0 && !documentation.summary && (
        <div className="space-y-1">
          <h4 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-ink-faint">
            Comments
          </h4>
          {documentation.inlineComments.map((c, i) => (
            <p key={i} className="text-[12px] text-ink-muted italic">
              {c}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
