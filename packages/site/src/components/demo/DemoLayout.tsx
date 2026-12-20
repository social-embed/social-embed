import { type ReactNode, useState } from "react";

type DemoNavItem = {
  label: string;
  href: string;
  items?: DemoNavItem[];
};

type DemoLayoutProps = {
  title?: string;
  currentPath: string;
  children: ReactNode;
};

const navigation: DemoNavItem[] = [
  { href: "/demo/", label: "Overview" },
  {
    href: "/demo/ux/",
    items: [
      { href: "/demo/ux/button/", label: "Button" },
      { href: "/demo/ux/aside/", label: "Aside" },
    ],
    label: "UX Components",
  },
  {
    href: "/demo/widgets/",
    items: [
      {
        href: "/demo/widgets/playground/",
        items: [
          { href: "/demo/widgets/playground/wc/", label: "WC Playground" },
          { href: "/demo/widgets/playground/lib/", label: "Lib Playground" },
        ],
        label: "Playground",
      },
      { href: "/demo/widgets/search/", label: "Search" },
    ],
    label: "Widgets",
  },
];

function NavItem({
  item,
  normalizedPath,
  depth = 0,
}: {
  item: DemoNavItem;
  normalizedPath: string;
  depth?: number;
}): ReactNode {
  const itemPath = item.href.replace(/\/$/, "");
  const isActive =
    normalizedPath === itemPath || normalizedPath.startsWith(`${itemPath}/`);
  const isExactMatch = normalizedPath === itemPath;

  // Top-level items
  if (depth === 0) {
    return (
      <div key={item.href}>
        <a
          aria-current={isExactMatch ? "page" : undefined}
          className={`block rounded-md px-3 py-2 text-sm no-underline transition ${
            isActive
              ? "bg-slate-200 font-medium text-slate-900 dark:bg-slate-800 dark:text-white"
              : "text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          }`}
          href={item.href}
        >
          {item.label}
        </a>
        {item.items && isActive && (
          <div className="ml-3 mt-1 space-y-1 border-l border-slate-200 pl-3 dark:border-slate-700">
            {item.items.map((subItem) => (
              <NavItem
                depth={depth + 1}
                item={subItem}
                key={subItem.href}
                normalizedPath={normalizedPath}
              />
            ))}
          </div>
        )}
      </div>
    );
  }

  // Nested items
  return (
    <div key={item.href}>
      <a
        aria-current={isExactMatch ? "page" : undefined}
        className={`block rounded-md px-2 py-1.5 text-xs no-underline transition ${
          isExactMatch
            ? "font-medium text-slate-900 dark:text-white"
            : isActive
              ? "font-medium text-slate-700 dark:text-slate-200"
              : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        }`}
        href={item.href}
      >
        {item.label}
      </a>
      {item.items && isActive && (
        <div className="ml-2 mt-1 space-y-1 border-l border-slate-200 pl-2 dark:border-slate-700">
          {item.items.map((subItem) => (
            <NavItem
              depth={depth + 1}
              item={subItem}
              key={subItem.href}
              normalizedPath={normalizedPath}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function DemoLayout({
  title = "Demo",
  currentPath,
  children,
}: DemoLayoutProps): ReactNode {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  // Normalize path (remove trailing slash for comparison)
  const normalizedPath = currentPath.replace(/\/$/, "") || "/demo";

  return (
    <div className="flex h-full min-h-0">
      {/* Sidebar */}
      <div className="hidden w-56 shrink-0 border-r border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50 md:block">
        <div className="se-scroll sticky top-0 flex h-full flex-col overflow-y-auto overscroll-contain p-4">
          <p className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">
            {title}
          </p>
          <nav aria-label="Demo navigation" className="space-y-1">
            {navigation.map((item) => (
              <NavItem
                item={item}
                key={item.href}
                normalizedPath={normalizedPath}
              />
            ))}
          </nav>
        </div>
      </div>

      {/* Mobile bar + content */}
      <div className="flex flex-1 flex-col min-w-0">
        <div className="border-b border-slate-200 dark:border-slate-800 md:hidden">
          <div className="flex items-center justify-between gap-2 px-4 py-2.5">
            <p className="text-base font-semibold text-slate-900 dark:text-white">
              {title}
            </p>
            <button
              aria-controls="demo-mobile-nav"
              aria-expanded={mobileNavOpen}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-600 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer bg-white dark:bg-slate-800"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              type="button"
            >
              {mobileNavOpen ? "Close" : "Menu"}
            </button>
          </div>
          {mobileNavOpen && (
            <nav
              aria-label="Mobile demo navigation"
              className="border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 px-4 py-3 space-y-1"
              id="demo-mobile-nav"
            >
              {navigation.map((item) => (
                <NavItem
                  item={item}
                  key={item.href}
                  normalizedPath={normalizedPath}
                />
              ))}
            </nav>
          )}
        </div>

        {/* Main content */}
        <main
          className="se-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain"
          id="main-content"
          tabIndex={-1}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
