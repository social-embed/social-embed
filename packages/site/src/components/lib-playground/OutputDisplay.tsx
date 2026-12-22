import { javascriptLanguage } from "@codemirror/lang-javascript";
import { highlightTree, tagHighlighter, tags as t } from "@lezer/highlight";
import { useEffect, useState } from "react";
import { copyToClipboard } from "../../lib/clipboard";
import { getProviderDisplayInfo, type ProviderType } from "./constants";

const snippetHighlighter = tagHighlighter([
  {
    class:
      "text-[var(--color-mv-purple-700)] dark:text-[var(--color-mv-purple-300)]",
    tag: t.keyword,
  },
  {
    class:
      "text-[var(--color-mv-yellow-700)] dark:text-[var(--color-mv-yellow-300)]",
    tag: t.string,
  },
  {
    class:
      "text-[var(--color-mv-blue-700)] dark:text-[var(--color-mv-blue-300)]",
    tag: t.function(t.variableName),
  },
  {
    class:
      "text-[var(--color-mv-blue-700)] dark:text-[var(--color-mv-blue-300)]",
    tag: t.number,
  },
  {
    class:
      "text-[var(--color-mv-orange-700)] dark:text-[var(--color-mv-orange-300)]",
    tag: t.bool,
  },
  { class: "italic text-[var(--color-muted)]", tag: t.comment },
  {
    class: "text-slate-500 dark:text-slate-400",
    tag: [t.punctuation, t.operator],
  },
]);

interface HighlightSegment {
  className: string;
  from: number;
  text: string;
}

function highlightJsSnippet(code: string): HighlightSegment[] {
  const tree = javascriptLanguage.parser.parse(code);
  const segments: HighlightSegment[] = [];
  let pos = 0;

  highlightTree(tree, snippetHighlighter, (from, to, className) => {
    if (from > pos) {
      segments.push({ className: "", from: pos, text: code.slice(pos, from) });
    }
    segments.push({ className, from, text: code.slice(from, to) });
    pos = to;
  });

  if (pos < code.length) {
    segments.push({ className: "", from: pos, text: code.slice(pos) });
  }

  return segments;
}

export interface LibOutput {
  /** Original input URL */
  input: string;
  /** Detected provider type */
  provider: ProviderType | null;
  /** Fallback display name directly from @social-embed/lib */
  providerName?: string;
  /** Extracted ID(s) */
  providerId: string | string[] | null;
  /** Generated embed URL */
  embedUrl: string | null;
  /** Whether URL is valid */
  isValid: boolean;
  /** Error message if parsing failed */
  error?: string;
  /** YouTube-specific: is this a Shorts URL? */
  isShorts?: boolean;
}

interface OutputDisplayProps {
  /** The transformation output to display */
  output: LibOutput | null;
  /** Additional CSS classes */
  className?: string;
  /** Compact mode for mini display */
  compact?: boolean;
  /** Optional import specifier to render a copyable usage snippet */
  importSpecifier?: string;
}

interface OutputRowProps {
  label: string;
  value: string | null | undefined;
  isCode?: boolean;
  copyable?: boolean;
  colorClass?: string;
}

function CopyButton({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false);

  // Reset copied state after 1500ms with proper cleanup
  useEffect(() => {
    if (!copied) return;
    const timeoutId = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timeoutId);
  }, [copied]);

  const handleCopy = async () => {
    const result = await copyToClipboard(value);
    if (result.success) {
      setCopied(true);
    }
  };

  return (
    <button
      aria-label={copied ? `Copied ${label}` : `Copy ${label}`}
      className={`shrink-0 h-7 w-7 [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px] inline-flex items-center justify-center rounded-md border-0 bg-transparent transition-colors cursor-pointer select-none ${
        copied
          ? "text-green-700 dark:text-green-400"
          : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200 dark:hover:bg-slate-700"
      }`}
      onClick={() => {
        void handleCopy();
      }}
      title={copied ? `Copied ${label}` : `Copy ${label}`}
      type="button"
    >
      {copied ? (
        <svg
          aria-hidden="true"
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            d="M5 13l4 4L19 7"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
          />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
          />
        </svg>
      )}
      <span aria-live="polite" className="sr-only">
        {copied ? `Copied ${label}` : ""}
      </span>
    </button>
  );
}

function OutputRow({
  label,
  value,
  isCode = false,
  copyable = false,
  colorClass,
}: OutputRowProps) {
  if (value === null || value === undefined) {
    return null;
  }

  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:gap-2 group">
      <span className="text-xs font-medium text-slate-600 dark:text-slate-300 min-w-[80px] shrink-0 sm:h-7 sm:inline-flex sm:items-center">
        {label}:
      </span>
      <div className="flex items-start gap-1.5 min-w-0 flex-1">
        <span
          className={`text-sm leading-5 py-1 [overflow-wrap:anywhere] ${
            isCode
              ? "font-mono text-slate-800 dark:text-slate-200"
              : colorClass || "text-slate-900 dark:text-slate-100"
          }`}
        >
          {value}
        </span>
        {copyable && <CopyButton label={label} value={value} />}
      </div>
    </div>
  );
}

/**
 * Display component for library transformation output.
 * Shows provider, ID, embed URL, and metadata.
 */
export function OutputDisplay({
  output,
  className = "",
  compact = false,
  importSpecifier,
}: OutputDisplayProps) {
  if (!output) {
    return (
      <div
        className={`p-4 rounded-lg border border-dashed border-slate-300 dark:border-slate-600 ${className}`}
      >
        <p className="text-sm text-slate-600 dark:text-slate-300 text-center">
          Enter a URL above to see the transformation output
        </p>
      </div>
    );
  }

  if (!output.isValid || output.error) {
    return (
      <div
        className={`p-4 rounded-lg border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-900/20 ${className}`}
        role="alert"
      >
        <div className="flex items-start gap-2">
          <svg
            aria-hidden="true"
            className="w-5 h-5 shrink-0 mt-0.5 text-red-700 dark:text-red-400"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            viewBox="0 0 24 24"
          >
            <path
              d="M12 9v3.75m0 3.75h.008v.008H12v-.008zm9.303-1.124L13.732 4.5a2 2 0 00-3.464 0L2.697 15.376A2 2 0 004.429 18.5h15.142a2 2 0 001.732-3.124z"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <div>
            <p className="text-sm font-medium text-red-800 dark:text-red-300">
              Could not parse URL
            </p>
            <p className="text-xs text-red-700 dark:text-red-300 mt-1">
              {output.error || "No matching provider found for this URL"}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const providerInfo = output.provider
    ? getProviderDisplayInfo(output.provider)
    : output.providerName
      ? {
          colorClass: "text-slate-900 dark:text-slate-100",
          name: output.providerName,
        }
      : null;

  // Check if providerId is an array with multiple values
  const isArrayId =
    Array.isArray(output.providerId) && output.providerId.length > 1;

  // IDs can repeat, so key each by its value plus its occurrence number.
  const idCounts = new Map<string, number>();
  const idItems = Array.isArray(output.providerId)
    ? output.providerId.map((id) => {
        const occurrence = idCounts.get(id) ?? 0;
        idCounts.set(id, occurrence + 1);
        return { id, key: `${id}#${occurrence}` };
      })
    : [];

  const snippet =
    !compact && importSpecifier
      ? `import { convertUrlToEmbedUrl } from "${importSpecifier}";\n\nconst embedUrl = convertUrlToEmbedUrl(${JSON.stringify(output.input)});`
      : null;

  const containerClass = compact
    ? `pt-3 border-t border-slate-200 dark:border-slate-700 ${className}`
    : `p-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 ${className}`;

  return (
    <div className={containerClass} data-testid="output-display">
      <div className={`flex flex-col ${compact ? "gap-1.5" : "gap-2.5"}`}>
        {/* Provider */}
        {providerInfo && (
          <div className="flex items-center gap-2">
            <span
              className={`text-sm font-semibold ${providerInfo.colorClass}`}
            >
              {providerInfo.name}
            </span>
            {output.isShorts && (
              <span className="px-1.5 py-0.5 text-xs bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded">
                Shorts
              </span>
            )}
          </div>
        )}

        {/* ID - with individual copy buttons for array values */}
        {isArrayId ? (
          <div className="flex flex-col gap-0.5 sm:flex-row sm:items-start sm:gap-2 group">
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300 min-w-[80px] shrink-0 sm:h-7 sm:inline-flex sm:items-center">
              ID:
            </span>
            <div className="flex items-start gap-1.5 min-w-0 flex-1 flex-wrap">
              {idItems.map(({ id, key }, index) => (
                <span className="inline-flex items-center gap-0.5" key={key}>
                  <span className="text-sm leading-5 py-1 font-mono text-slate-800 dark:text-slate-200">
                    {id}
                  </span>
                  <CopyButton label={`ID part ${index + 1}`} value={id} />
                  {index < idItems.length - 1 && (
                    <span className="text-slate-500 dark:text-slate-400 mr-1">
                      ,
                    </span>
                  )}
                </span>
              ))}
            </div>
          </div>
        ) : (
          <OutputRow
            copyable
            isCode
            label="ID"
            value={
              Array.isArray(output.providerId)
                ? output.providerId[0]
                : output.providerId
            }
          />
        )}

        {/* Embed URL */}
        <OutputRow copyable isCode label="Embed URL" value={output.embedUrl} />

        {/* Original URL (only in non-compact mode) */}
        {!compact && <OutputRow isCode label="Input" value={output.input} />}

        {/* Copyable JS/TS snippet reflecting the selected import target */}
        {snippet && (
          <div className="pt-3 border-t border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Usage snippet
              </span>
              <CopyButton label="usage snippet" value={snippet} />
            </div>
            <pre className="se-scroll-code m-0 p-2.5 rounded-md bg-white dark:bg-slate-950 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto">
              <code>
                {highlightJsSnippet(snippet).map((seg) =>
                  seg.className ? (
                    <span className={seg.className} key={seg.from}>
                      {seg.text}
                    </span>
                  ) : (
                    seg.text
                  ),
                )}
              </code>
            </pre>
          </div>
        )}
      </div>
    </div>
  );
}
