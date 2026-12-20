import { DemoCard } from "./DemoCard";

/**
 * Playground widgets browse page - shows WC and Lib playground widgets.
 */
export function DemoWidgetsPlaygroundBrowse() {
  return (
    <div className="space-y-8 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Playground Widgets
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          Compact, responsive playground widgets for testing embeds and URL
          transformations.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DemoCard
          description="Compact code editor with live preview and console output"
          href="/demo/widgets/playground/wc"
          preview={
            <div className="flex flex-col items-center gap-1">
              <svg
                aria-hidden="true"
                className="w-7 h-7 text-slate-600 dark:text-slate-400"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
              >
                <rect height="14" rx="2" width="18" x="3" y="5" />
                <path
                  d="m10 9 5 3-5 3V9Z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Code + Preview + Console
              </span>
            </div>
          }
          title="WC Playground"
        />
        <DemoCard
          description="URL transformation tester with provider detection"
          href="/demo/widgets/playground/lib"
          preview={
            <div className="flex flex-col items-center gap-1">
              <svg
                aria-hidden="true"
                className="w-7 h-7 text-slate-600 dark:text-slate-400"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
              >
                <path
                  d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                URL → Embed URL
              </span>
            </div>
          }
          title="Lib Playground"
        />
      </div>
    </div>
  );
}
