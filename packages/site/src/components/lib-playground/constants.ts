/**
 * Constants for the library playground component.
 * Provider display metadata and library source configurations.
 */

import {
  GLOBAL_REROLL_EXCLUDED_PROVIDERS,
  PROVIDER_CHECK_ORDER,
  type ProviderType,
  URL_POOLS,
} from "../../lib/constants";

// Re-export for convenience
export type { ProviderType };
export { PROVIDER_CHECK_ORDER, URL_POOLS };

/**
 * Extended provider type including 'all' for no filtering.
 */
export type ProviderFilter = ProviderType | "all";

/**
 * Display metadata for each provider in the UI.
 */
interface ProviderDisplayInfo {
  /** Human-readable name */
  name: string;
  /** Tailwind color class for badges/accents */
  colorClass: string;
}

/**
 * Provider display information for UI rendering.
 */
export const PROVIDER_DISPLAY: Record<ProviderType, ProviderDisplayInfo> = {
  dailymotion: {
    colorClass: "text-blue-700 dark:text-blue-400",
    name: "DailyMotion",
  },
  edpuzzle: {
    colorClass: "text-indigo-700 dark:text-indigo-400",
    name: "EdPuzzle",
  },
  loom: {
    colorClass: "text-purple-700 dark:text-purple-400",
    name: "Loom",
  },
  "spotify-album": {
    colorClass: "text-green-700 dark:text-green-400",
    name: "Spotify Album",
  },
  "spotify-artist": {
    colorClass: "text-green-700 dark:text-green-400",
    name: "Spotify Artist",
  },
  "spotify-episode": {
    colorClass: "text-green-700 dark:text-green-400",
    name: "Spotify Episode",
  },
  "spotify-playlist": {
    colorClass: "text-green-700 dark:text-green-400",
    name: "Spotify Playlist",
  },
  "spotify-show": {
    colorClass: "text-green-700 dark:text-green-400",
    name: "Spotify Show",
  },
  "spotify-track": {
    colorClass: "text-green-700 dark:text-green-400",
    name: "Spotify Track",
  },
  vimeo: {
    colorClass: "text-blue-700 dark:text-blue-400",
    name: "Vimeo",
  },
  wistia: {
    colorClass: "text-cyan-700 dark:text-cyan-400",
    name: "Wistia",
  },
  youtube: {
    colorClass: "text-red-700 dark:text-red-400",
    name: "YouTube",
  },
  "youtube-shorts": {
    colorClass: "text-red-700 dark:text-red-400",
    name: "YouTube Shorts",
  },
};

/**
 * Library source types for loading @social-embed/lib.
 */
export type LibSourceType =
  | "local"
  | "esm-sh-gh"
  | "esm-sh"
  | "unpkg"
  | "jsdelivr";

/**
 * Library source configuration.
 */
interface LibSourceConfig {
  /** Display label */
  label: string;
  /** Module specifier used in generated import snippets */
  importSpecifier: string;
  /** CDN URL pattern (null for local/npm package specifier) */
  urlPattern: string | null;
  /** Description for tooltip */
  description: string;
}

/**
 * Get the current git branch for esm.sh GitHub imports.
 * Falls back to 'master' if not available.
 */
function getGitBranch(): string {
  if (typeof __GIT_BRANCH__ !== "undefined") {
    return __GIT_BRANCH__;
  }
  return "master";
}

/**
 * Library import target configurations.
 * Order determines button display order in UI.
 */
export const LIB_SOURCES: Record<LibSourceType, LibSourceConfig> = {
  "esm-sh": {
    description: "Import ESM directly from esm.sh",
    importSpecifier: "https://esm.sh/@social-embed/lib",
    label: "esm.sh (npm)",
    urlPattern: "https://esm.sh/@social-embed/lib",
  },
  "esm-sh-gh": {
    description: "Import TypeScript source from GitHub via esm.sh",
    importSpecifier: `https://esm.sh/gh/social-embed/social-embed@${getGitBranch()}/packages/lib/src/index.ts`,
    label: "esm.sh (GitHub)",
    urlPattern: `https://esm.sh/gh/social-embed/social-embed@${getGitBranch()}/packages/lib/src/index.ts`,
  },
  jsdelivr: {
    description: "Import ESM bundle from jsDelivr",
    importSpecifier: "https://cdn.jsdelivr.net/npm/@social-embed/lib/+esm",
    label: "jsDelivr",
    urlPattern: "https://cdn.jsdelivr.net/npm/@social-embed/lib/+esm",
  },
  local: {
    description: "Import from installed npm package (@social-embed/lib)",
    importSpecifier: "@social-embed/lib",
    label: "npm",
    urlPattern: null,
  },
  unpkg: {
    description: "Import ESM bundle from unpkg",
    importSpecifier: "https://unpkg.com/@social-embed/lib/dist/lib.js",
    label: "unpkg",
    urlPattern: "https://unpkg.com/@social-embed/lib/dist/lib.js",
  },
};

/**
 * Ordered list of library source types for UI rendering.
 */
export const LIB_SOURCE_ORDER: readonly LibSourceType[] = [
  "local",
  "esm-sh-gh",
  "esm-sh",
  "unpkg",
  "jsdelivr",
];

/**
 * Default library source.
 */
export const DEFAULT_LIB_SOURCE: LibSourceType = "local";

/**
 * Get all provider types as an array for iteration.
 */
export function getAllProviderTypes(): readonly ProviderType[] {
  return PROVIDER_CHECK_ORDER;
}

/**
 * Get all provider filter options including 'all'.
 */
export function getProviderFilterOptions(): readonly ProviderFilter[] {
  return ["all", ...PROVIDER_CHECK_ORDER];
}

/**
 * Get display info for a provider, with fallback for 'all'.
 */
export function getProviderDisplayInfo(
  provider: ProviderFilter,
): ProviderDisplayInfo {
  if (provider === "all") {
    return {
      colorClass: "text-slate-600 dark:text-slate-400",
      name: "All Providers",
    };
  }
  return PROVIDER_DISPLAY[provider];
}

/**
 * Get URL pool for a provider filter.
 * When 'all', combines all provider pools.
 */
export function getUrlPoolForFilter(filter: ProviderFilter): readonly string[] {
  if (filter === "all") {
    return PROVIDER_CHECK_ORDER.filter(
      (provider) => !GLOBAL_REROLL_EXCLUDED_PROVIDERS.has(provider),
    ).flatMap((provider) => URL_POOLS[provider] ?? []);
  }
  return URL_POOLS[filter] ?? [];
}
