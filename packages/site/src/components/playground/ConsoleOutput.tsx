import type { ConsoleEntry } from "./PreviewPane";

interface ConsoleOutputProps {
  logs: ConsoleEntry[];
  onClear?: () => void;
  className?: string;
  isOpen: boolean;
  onToggle: () => void;
  /** Whether the header toggles collapse/expand (false inside mobile tabpanel) */
  collapsible?: boolean;
}

const LOG_TYPE_STYLES: Record<ConsoleEntry["type"], string> = {
  error: "text-red-700 dark:text-red-400",
  info: "text-sky-700 dark:text-sky-300",
  log: "text-slate-700 dark:text-slate-300",
  warn: "text-amber-800 dark:text-amber-300",
};

function LogTypeIcon({ type }: { type: ConsoleEntry["type"] }) {
  switch (type) {
    case "error":
      return (
        <svg
          aria-hidden="true"
          className="w-3.5 h-3.5 mt-0.5 shrink-0 select-none"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="m9 9 6 6m0-6-6 6" strokeLinecap="round" />
        </svg>
      );
    case "warn":
      return (
        <svg
          aria-hidden="true"
          className="w-3.5 h-3.5 mt-0.5 shrink-0 select-none"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
        >
          <path
            d="M12 9v4m0 3.5h.01M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "info":
      return (
        <svg
          aria-hidden="true"
          className="w-3.5 h-3.5 mt-0.5 shrink-0 select-none"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
        >
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5m0-8h.01" strokeLinecap="round" />
        </svg>
      );
    case "log":
      return (
        <svg
          aria-hidden="true"
          className="w-3.5 h-3.5 mt-0.5 shrink-0 select-none"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          viewBox="0 0 24 24"
        >
          <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

/**
 * Console output display for captured iframe logs.
 */
export function ConsoleOutput({
  logs,
  onClear,
  className = "",
  isOpen,
  onToggle,
  collapsible = true,
}: ConsoleOutputProps) {
  return (
    <div
      className={`flex flex-col bg-slate-50 dark:bg-slate-900 border-t border-slate-200 dark:border-slate-700 ${className}`}
    >
      {/* Header - clickable to toggle when collapsible */}
      <div className="flex items-center justify-between px-3 py-1 border-b border-slate-200 dark:border-slate-700">
        {collapsible ? (
          <button
            aria-expanded={isOpen}
            className="flex items-center gap-1.5 min-h-7 [@media(pointer:coarse)]:min-h-[44px] px-1.5 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none bg-transparent border-none rounded"
            onClick={onToggle}
            type="button"
          >
            <svg
              aria-hidden="true"
              className={`w-3.5 h-3.5 shrink-0 transition-transform ${isOpen ? "rotate-90" : ""}`}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              viewBox="0 0 24 24"
            >
              <path
                d="m9 6 6 6-6 6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Console
            {logs.length > 0 && (
              <span className="rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 px-1.5 py-0.5 text-xs leading-none">
                {logs.length}
              </span>
            )}
          </button>
        ) : (
          <span className="flex items-center gap-1.5 min-h-7 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-300 select-none">
            Console
            {logs.length > 0 && (
              <span className="rounded-full bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 px-1.5 py-0.5 text-xs leading-none">
                {logs.length}
              </span>
            )}
          </span>
        )}
        {isOpen && onClear && logs.length > 0 && (
          <button
            className="min-h-7 [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px] px-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100 cursor-pointer bg-transparent border-none rounded"
            onClick={onClear}
            type="button"
          >
            Clear
          </button>
        )}
      </div>

      {/* Log entries - only show when open */}
      {isOpen && (
        <div className="se-scroll flex-1 overflow-auto overscroll-contain p-2 font-mono text-xs">
          {logs.length === 0 ? (
            <div className="text-slate-600 dark:text-slate-400 italic">
              Console output will appear here...
            </div>
          ) : (
            <div className="space-y-1">
              {logs.map((entry) => (
                <div
                  className={`flex items-start gap-2 ${LOG_TYPE_STYLES[entry.type]}`}
                  key={entry.id}
                >
                  <LogTypeIcon type={entry.type} />
                  <span className="whitespace-pre-wrap [overflow-wrap:anywhere]">
                    {entry.args.join(" ")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
