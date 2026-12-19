import { DemoCard } from "./DemoCard";

/**
 * Widgets browse page - shows available widget categories.
 */
export function DemoWidgetsBrowse() {
  return (
    <div className="space-y-8 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Widgets
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          Embeddable, self-contained components for testing and showcasing
          social-embed features.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DemoCard
          description="Interactive playgrounds for web component and library testing"
          href="/demo/widgets/playground"
          preview={
            <div
              aria-hidden="true"
              className="flex items-center gap-3 text-slate-600 dark:text-slate-400"
            >
              <svg
                className="w-8 h-8"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
              >
                <rect height="12" rx="2" width="18" x="3" y="6" />
                <path
                  d="m10 9 5 3-5 3V9Z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="text-lg">+</span>
              <svg
                className="w-8 h-8"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
              >
                <path
                  d="m8 9-3 3 3 3m8-6 3 3-3 3m-5-9-2 12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          }
          title="Playground Widgets"
        />
        <DemoCard
          description="Custom search modal with configurable sub-result display modes"
          href="/demo/widgets/search"
          preview={
            <div
              aria-hidden="true"
              className="flex items-center gap-3 text-slate-600 dark:text-slate-400"
            >
              <svg
                className="w-8 h-8"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.75}
                viewBox="0 0 24 24"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" strokeLinecap="round" />
              </svg>
            </div>
          }
          title="Search Widget"
        />
      </div>
    </div>
  );
}
