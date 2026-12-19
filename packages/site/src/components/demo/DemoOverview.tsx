import { DemoCard } from "./DemoCard";

/**
 * Demo overview page with cards linking to subsections.
 */
export function DemoOverview() {
  return (
    <div className="space-y-8 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          Demo Overview
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          Explore UI components and patterns used in the social-embed site.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DemoCard
          description="Button styles including animated action buttons"
          href="/demo/ux"
          preview={
            <div aria-hidden="true" className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-sm bg-gradient-to-r from-indigo-600 to-purple-600 text-xs text-white shadow-sm">
                🎲
              </span>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-gradient-to-r from-indigo-600 to-purple-600 text-sm text-white shadow-sm">
                🎲
              </span>
            </div>
          }
          title="UX Components"
        />
        <DemoCard
          description="Embeddable playground widgets for testing embeds"
          href="/demo/widgets"
          preview={
            <div
              aria-hidden="true"
              className="flex items-center gap-3 text-slate-600 dark:text-slate-400"
            >
              <svg
                className="w-7 h-7"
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
                className="w-7 h-7"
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
          title="Widgets"
        />
      </div>
    </div>
  );
}
