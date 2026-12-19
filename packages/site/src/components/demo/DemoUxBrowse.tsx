import { DemoCard } from "./DemoCard";

/**
 * UX Components browse page.
 */
export function DemoUxBrowse() {
  return (
    <div className="space-y-8 p-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
          UX Components
        </h1>
        <p className="mt-2 text-slate-600 dark:text-slate-400">
          Interactive components for buttons, toggles, and other UI elements.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <DemoCard
          description="Button styles including animated action buttons"
          href="/demo/ux/button"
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
          title="Button"
        />
        <DemoCard
          description="Callout/admonition variants for notes, tips, cautions, and warnings"
          href="/demo/ux/aside"
          preview={
            <div className="flex flex-col gap-1 text-xs">
              <div className="flex items-center gap-1 rounded-r border-l-2 border-blue-600 bg-blue-50 px-2 py-0.5 dark:bg-blue-500/15">
                <span className="font-semibold text-blue-800 dark:text-blue-300">
                  Note
                </span>
              </div>
              <div className="flex items-center gap-1 rounded-r border-l-2 border-green-600 bg-green-50 px-2 py-0.5 dark:bg-green-500/15">
                <span className="font-semibold text-green-800 dark:text-green-300">
                  Tip
                </span>
              </div>
            </div>
          }
          title="Aside"
        />
      </div>
    </div>
  );
}
