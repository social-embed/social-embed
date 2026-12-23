import {
  convertUrlToEmbedUrl,
  getProviderFromUrl,
  isYouTubeShortsUrl,
} from "@social-embed/lib";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createRng, generateSeed } from "../../lib/seededRng";
import { RerollButton } from "../playground/RerollButton";
import { CopyLinkButton } from "./CopyLinkButton";
import {
  getProviderFilterOptions,
  getUrlPoolForFilter,
  LIB_SOURCES,
  type LibSourceType,
  type ProviderFilter,
  type ProviderType,
} from "./constants";
import { LibSourcePicker } from "./LibSourcePicker";
import {
  createShareableUrl,
  getLibStateFromUrl,
  type LibPlaygroundState,
  updateLibUrlWithState,
} from "./libPlaygroundState";
import { type LibOutput, OutputDisplay } from "./OutputDisplay";
import { ProviderSelector } from "./ProviderSelector";
import { UrlInput } from "./UrlInput";

interface LibPlaygroundProps {
  /** Display mode */
  mode?: "mini" | "full";
  /** Show compact header bar with state-carrying Open link in mini mode */
  showHeader?: boolean;
  /** Initial URL to test */
  initialUrl?: string;
  /** Initial provider filter */
  initialProvider?: ProviderFilter;
  /** Additional CSS classes */
  className?: string;
}

/**
 * Resolve a UI ProviderType from the real @social-embed/lib provider instance,
 * covering every URL format the library supports (including spotify: URIs,
 * dai.ly, wi.st, youtube-nocookie, and EdPuzzle).
 */
function resolveProviderType(
  providerName: string,
  providerId: string | string[],
  isShorts: boolean,
): ProviderType | null {
  switch (providerName.toLowerCase()) {
    case "youtube":
      return isShorts ? "youtube-shorts" : "youtube";
    case "vimeo":
      return "vimeo";
    case "dailymotion":
      return "dailymotion";
    case "edpuzzle":
      return "edpuzzle";
    case "loom":
      return "loom";
    case "wistia":
      return "wistia";
    case "spotify": {
      const spotifyKind = Array.isArray(providerId) ? providerId[1] : "";
      switch (spotifyKind) {
        case "album":
          return "spotify-album";
        case "artist":
          return "spotify-artist";
        case "episode":
          return "spotify-episode";
        case "playlist":
          return "spotify-playlist";
        case "show":
          return "spotify-show";
        case "track":
          return "spotify-track";
        default:
          return "spotify-track";
      }
    }
    default:
      return null;
  }
}

/**
 * Transform a URL using the library and return output data.
 */
function transformUrl(url: string): LibOutput {
  if (!url.trim()) {
    return {
      embedUrl: null,
      input: url,
      isValid: false,
      provider: null,
      providerId: null,
    };
  }

  try {
    const provider = getProviderFromUrl(url);

    if (!provider) {
      return {
        embedUrl: null,
        error: "No matching provider found for this URL",
        input: url,
        isValid: false,
        provider: null,
        providerId: null,
      };
    }

    const providerId = provider.getIdFromUrl(url);
    const embedUrl = convertUrlToEmbedUrl(url);
    const isShorts = isYouTubeShortsUrl(url);

    return {
      embedUrl: embedUrl || null,
      input: url,
      isShorts,
      isValid: true,
      provider: resolveProviderType(provider.name, providerId, isShorts),
      providerId,
      providerName: provider.name,
    };
  } catch (err) {
    return {
      embedUrl: null,
      error: err instanceof Error ? err.message : "Unknown error",
      input: url,
      isValid: false,
      provider: null,
      providerId: null,
    };
  }
}

/**
 * Select a random URL from the pool using a seeded RNG.
 */
function selectRandomUrl(filter: ProviderFilter, seed: string): string {
  const pool = getUrlPoolForFilter(filter);
  if (pool.length === 0) {
    return "";
  }

  const rng = createRng(seed);
  const index = Math.floor(rng() * pool.length);
  return pool[index];
}

/**
 * Main library playground component.
 * Allows testing @social-embed/lib functions interactively.
 */
export function LibPlayground({
  mode = "full",
  showHeader = false,
  initialUrl,
  initialProvider,
  className = "",
}: LibPlaygroundProps) {
  const [state, setState] = useState<LibPlaygroundState>(() => {
    const urlState = getLibStateFromUrl();
    return {
      ...urlState,
      providerFilter: initialProvider ?? urlState.providerFilter,
      url: initialUrl ?? urlState.url,
    };
  });

  // Check if reroll is available
  const canReroll = useMemo(() => {
    const options = getProviderFilterOptions();
    return options.length > 1;
  }, []);

  // Derived from the URL, so submitting needs no extra transform step.
  const output = useMemo<LibOutput | null>(
    () => (state.url ? transformUrl(state.url) : null),
    [state.url],
  );

  // Sync state to URL immediately - only in full mode
  useEffect(() => {
    if (mode === "mini") return; // Don't sync URL in mini mode
    updateLibUrlWithState(state);
  }, [state, mode]);

  const handleUrlChange = useCallback((url: string) => {
    setState((prev) => {
      const providerFilter =
        prev.providerFilter !== "all" &&
        transformUrl(url).provider !== prev.providerFilter
          ? "all"
          : prev.providerFilter;
      return { ...prev, providerFilter, seed: undefined, url };
    });
  }, []);

  const handleProviderChange = useCallback((providerFilter: ProviderFilter) => {
    setState((prev) => {
      if (providerFilter === "all") {
        return { ...prev, providerFilter, seed: undefined };
      }
      const pool = getUrlPoolForFilter(providerFilter);
      return {
        ...prev,
        providerFilter,
        seed: undefined,
        url: pool[0] ?? prev.url,
      };
    });
  }, []);

  const handleLibSourceChange = useCallback((libSource: LibSourceType) => {
    setState((prev) => ({ ...prev, libSource }));
  }, []);

  const handleReroll = useCallback(() => {
    const pool = getUrlPoolForFilter(state.providerFilter);
    let newSeed = generateSeed();
    let newUrl = selectRandomUrl(state.providerFilter, newSeed);
    if (pool.length > 1) {
      for (let attempt = 0; attempt < 5 && newUrl === state.url; attempt++) {
        newSeed = generateSeed();
        newUrl = selectRandomUrl(state.providerFilter, newSeed);
      }
    }
    setState((prev) => ({ ...prev, seed: newSeed, url: newUrl }));
  }, [state.providerFilter, state.url]);

  const isMini = mode === "mini";

  const fullSizeUrl = useMemo(
    () =>
      isMini && showHeader
        ? createShareableUrl(state, "/lib/playground/")
        : "/lib/playground/",
    [isMini, showHeader, state],
  );

  const controls = (
    <>
      {/* Header controls - full mode only */}
      {!isMini && (
        <div className="flex flex-wrap items-center gap-2">
          <ProviderSelector
            onChange={handleProviderChange}
            value={state.providerFilter}
          />
          {canReroll && (
            <RerollButton
              className="h-7! [@media(pointer:coarse)]:h-[44px]!"
              onClick={handleReroll}
              showLabel
              variant="sm"
            />
          )}
          <CopyLinkButton
            className="ml-auto"
            getUrl={() => createShareableUrl(state)}
          />
        </div>
      )}

      {/* URL Input with reroll */}
      <div className={isMini ? "flex items-center gap-2" : ""}>
        <UrlInput
          className={isMini ? "flex-1" : ""}
          onChange={handleUrlChange}
          placeholder={
            isMini
              ? "Paste a URL..."
              : "Paste a media URL (YouTube, Vimeo, Spotify, etc.)"
          }
          value={state.url}
        />
        {isMini && canReroll && (
          <RerollButton onClick={handleReroll} variant="lg" />
        )}
      </div>

      {/* Output Display */}
      <OutputDisplay
        compact={isMini}
        importSpecifier={
          isMini ? undefined : LIB_SOURCES[state.libSource].importSpecifier
        }
        output={output}
      />

      {/* Import snippet target picker - full mode only */}
      {!isMini && (
        <div className="pt-2 border-t border-slate-200 dark:border-slate-700">
          <p className="text-xs text-slate-600 dark:text-slate-300 mb-2">
            Import snippet target:
          </p>
          <LibSourcePicker
            onChange={handleLibSourceChange}
            value={state.libSource}
          />
        </div>
      )}
    </>
  );

  if (isMini && showHeader) {
    return (
      <div className={`flex flex-col ${className}`}>
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 px-3 py-1.5 min-h-[2.5rem]">
          <code className="text-xs font-mono font-medium text-slate-700 dark:text-slate-300">
            @social-embed/lib
          </code>
          <a
            aria-label="Open full library playground"
            className="inline-flex items-center justify-center gap-1.5 h-7 px-1.5 [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px] rounded-md text-xs font-medium whitespace-nowrap text-[var(--color-link)] hover:text-[var(--color-link-hover)] hover:bg-slate-200/60 dark:hover:bg-slate-700/60 shrink-0 transition-colors"
            href={fullSizeUrl}
            title="Open full playground"
          >
            <svg
              aria-hidden="true"
              className="w-3.5 h-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.75}
              viewBox="0 0 20 20"
            >
              <path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5" />
            </svg>
            <span>Open</span>
          </a>
        </div>
        <div className="p-3 sm:p-4 flex flex-col gap-4">{controls}</div>
      </div>
    );
  }

  return <div className={`flex flex-col gap-4 ${className}`}>{controls}</div>;
}
