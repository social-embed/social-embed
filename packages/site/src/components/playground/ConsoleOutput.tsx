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

const LOG_TYPE_ICONS: Record<ConsoleEntry["type"], string> = {
  error: "✕",
  info: "ℹ",
  log: "›",
  warn: "⚠",
};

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
            className="flex items-center gap-1.5 min-h-7 px-1.5 py-0.5 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none bg-transparent border-none rounded"
            onClick={onToggle}
            type="button"
          >
            <span aria-hidden="true" className="text-xs">
              {isOpen ? "▼" : "▶"}
            </span>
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
            className="min-h-7 px-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100 cursor-pointer bg-transparent border-none rounded"
            onClick={onClear}
            type="button"
          >
            Clear
          </button>
        )}
      </div>

      {/* Log entries - only show when open */}
      {isOpen && (
        <div className="flex-1 overflow-auto p-2 font-mono text-xs">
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
                  <span aria-hidden="true" className="select-none shrink-0">
                    {LOG_TYPE_ICONS[entry.type]}
                  </span>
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
