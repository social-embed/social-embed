import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  CDN_SOURCE_LABELS,
  type CdnSource,
  getCdnUrls,
  type SimpleCdnSourceType,
} from "../../lib/cdnSources";
import { encodePlaygroundState } from "../../lib/playgroundState";
import { generateSeed } from "../../lib/seededRng";
import { CodeEditor } from "./CodeEditor";
import { ConsoleOutput } from "./ConsoleOutput";
import {
  type ConsoleEntry,
  PreviewPane,
  type PreviewPaneHandle,
} from "./PreviewPane";
import { DEFAULT_PRESET, getPresetById, PRESETS } from "./presets";
import { RerollButton } from "./RerollButton";
import { applySeededUrls, canRandomize } from "./urlReplacer";

// CDN options for the select (same order as full playground, excluding custom)
const CDN_OPTIONS: SimpleCdnSourceType[] = [
  "local",
  "cdn-dev",
  "esm-sh-gh",
  "esm-sh",
  "unpkg",
  "jsdelivr",
];

function subscribeMobileQuery(onStoreChange: () => void): () => void {
  const mq = window.matchMedia("(max-width: 639px)");
  mq.addEventListener("change", onStoreChange);
  return () => mq.removeEventListener("change", onStoreChange);
}

function getMobileSnapshot(): boolean {
  return window.matchMedia("(max-width: 639px)").matches;
}

function getServerMobileSnapshot(): boolean {
  return false;
}

type TabId = "code" | "console" | "preview";
const TAB_ORDER: readonly TabId[] = ["code", "preview", "console"];

interface TabButtonProps {
  active: boolean;
  badge?: number;
  children: React.ReactNode;
  controlsId: string;
  id: string;
  onClick: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
  tabRef: (el: HTMLButtonElement | null) => void;
}

function TabButton({
  active,
  badge,
  children,
  controlsId,
  id,
  onClick,
  onKeyDown,
  tabRef,
}: TabButtonProps) {
  return (
    <button
      aria-controls={controlsId}
      aria-selected={active}
      className={`
        flex-1 py-2 px-3 [@media(pointer:coarse)]:min-h-[44px] text-xs font-medium border-b-2 transition-colors cursor-pointer
        ${
          active
            ? "border-indigo-500 text-indigo-700 dark:text-indigo-300"
            : "border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100"
        }
      `}
      id={id}
      onClick={onClick}
      onKeyDown={onKeyDown}
      ref={tabRef}
      role="tab"
      tabIndex={active ? 0 : -1}
      type="button"
    >
      <span className="inline-flex items-center gap-1.5">
        {children}
        {badge !== undefined && badge > 0 && (
          <span className="min-w-[1.25rem] h-5 px-1.5 rounded-full text-xs font-semibold inline-flex items-center justify-center bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200">
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </span>
    </button>
  );
}

interface MiniPlaygroundProps {
  /** Additional CSS classes */
  className?: string;
  /** Height for the code editor section (e.g., "200px", "50%") */
  codeHeight?: string;
  /** Height for the iframe/preview section (e.g., "300px", "50%") */
  iframeHeight?: string;
  /** Initial HTML code (overrides preset) */
  initialCode?: string;
  /** Initial preset ID */
  initialPreset?: string;
}

/**
 * Compact playground widget with mobile tab support.
 * Simplified version of the full Playground without URL state management.
 */
export function MiniPlayground({
  className = "",
  codeHeight,
  iframeHeight,
  initialCode,
  initialPreset,
}: MiniPlaygroundProps) {
  // Determine initial preset and code
  const [presetId, setPresetId] = useState(() => {
    if (initialCode) return undefined; // Custom code, no preset
    if (initialPreset) return initialPreset;
    return DEFAULT_PRESET.id;
  });

  const [code, setCode] = useState(() => {
    if (initialCode) return initialCode;
    if (initialPreset) {
      const preset = getPresetById(initialPreset);
      return preset?.code ?? DEFAULT_PRESET.code;
    }
    return DEFAULT_PRESET.code;
  });

  // Template for reroll (preserves original code with URL placeholders)
  const [templateCode, setTemplateCode] = useState<string | undefined>(
    undefined,
  );

  // Seed for URL randomization (enables compact share links)
  const [seed, setSeed] = useState<string | undefined>(undefined);

  const instanceId = useId();
  const tabRefs = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});
  const [consoleLogs, setConsoleLogs] = useState<ConsoleEntry[]>([]);
  const [stableCode, setStableCode] = useState(code);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [activeTab, setActiveTab] = useState<TabId>("preview");
  const [isConsoleOpen, setIsConsoleOpen] = useState(false);
  const isMobileView = useSyncExternalStore(
    subscribeMobileQuery,
    getMobileSnapshot,
    getServerMobileSnapshot,
  );
  const [cdnSource, setCdnSource] = useState<CdnSource>({ type: "local" });
  const previewRef = useRef<PreviewPaneHandle>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasReactivelyMutatedRef = useRef(false);

  const handleTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, current: TabId) => {
      const idx = TAB_ORDER.indexOf(current);
      let nextIdx = idx;
      if (e.key === "ArrowLeft") {
        nextIdx = (idx - 1 + TAB_ORDER.length) % TAB_ORDER.length;
      } else if (e.key === "ArrowRight") {
        nextIdx = (idx + 1) % TAB_ORDER.length;
      } else if (e.key === "Home") {
        nextIdx = 0;
      } else if (e.key === "End") {
        nextIdx = TAB_ORDER.length - 1;
      } else {
        return;
      }
      e.preventDefault();
      const nextTab = TAB_ORDER[nextIdx];
      setActiveTab(nextTab);
      tabRefs.current[nextTab]?.focus();
    },
    [],
  );

  const cdnUrls = useMemo(() => getCdnUrls(cdnSource), [cdnSource]);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const commitPreviewCode = useCallback((nextCode: string) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (wasReactivelyMutatedRef.current) {
      wasReactivelyMutatedRef.current = false;
      setReloadVersion((prev) => prev + 1);
    }
    setStableCode(nextCode);
  }, []);

  // Handle code changes from editor
  const handleCodeChange = useCallback(
    (newCode: string) => {
      setCode(newCode);
      // User edited - clear template, preset, and seed; their edit becomes the source of truth
      setTemplateCode(undefined);
      setPresetId(undefined);
      setSeed(undefined);
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        commitPreviewCode(newCode);
      }, 500);
    },
    [commitPreviewCode],
  );

  // Handle console messages from preview
  const handleConsoleMessage = useCallback((entry: ConsoleEntry) => {
    setConsoleLogs((prev) => [...prev, entry]);
  }, []);

  const handleClearConsole = useCallback(() => {
    setConsoleLogs([]);
  }, []);

  // Mobile-aware console toggle: on mobile, switch tabs; on desktop, collapse/expand
  const handleConsoleToggle = useCallback(() => {
    const isMobile = window.matchMedia("(max-width: 639px)").matches;
    if (isMobile) {
      setActiveTab((prev) => (prev === "console" ? "preview" : "console"));
    } else {
      setIsConsoleOpen((prev) => !prev);
    }
  }, []);

  const handleCdnSourceChange = useCallback((type: SimpleCdnSourceType) => {
    setCdnSource({ type });
    setConsoleLogs([]); // Clear console on CDN change
  }, []);

  const handlePresetChange = useCallback(
    (id: string) => {
      const preset = getPresetById(id);
      if (preset) {
        setCode(preset.code);
        setPresetId(id);
        setTemplateCode(undefined);
        setSeed(undefined);
        setConsoleLogs([]);
        commitPreviewCode(preset.code);
      }
    },
    [commitPreviewCode],
  );

  // Reroll handler - generates new seed and updates URLs
  const handleReroll = useCallback(() => {
    // Get template (existing template or current code)
    const template = templateCode ?? code;

    // Retry briefly so multi-URL pools avoid picking the currently displayed URL.
    let newSeed = generateSeed();
    let result = applySeededUrls(template, newSeed);
    for (let attempt = 0; attempt < 5 && result.html === code; attempt++) {
      newSeed = generateSeed();
      result = applySeededUrls(template, newSeed);
    }

    const { html, updates } = result;
    const hadPendingDebounce = debounceTimerRef.current !== null;

    setCode(html);
    setTemplateCode(template); // Preserve template for future rerolls
    setSeed(newSeed); // Store seed for compact share links

    if (hadPendingDebounce) {
      commitPreviewCode(html);
      return;
    }

    if (html === code) {
      return;
    }

    const allSent =
      updates.length > 0 &&
      updates.every(
        (update) =>
          previewRef.current?.updateAttribute(
            update.selector,
            update.attribute,
            update.value,
          ) === true,
      );

    if (allSent) {
      wasReactivelyMutatedRef.current = true;
    } else {
      commitPreviewCode(html);
    }
  }, [code, templateCode, commitPreviewCode]);

  // Check if current code can be randomized
  const canReroll = useMemo(() => canRandomize(code), [code]);

  // Generate full size playground URL with current state
  const fullSizeUrl = useMemo(() => {
    const encoded = encodePlaygroundState({
      cdnSource,
      code,
      presetId,
      seed,
      templateCode,
    });
    return encoded ? `/wc/playground/?state=${encoded}` : "/wc/playground/";
  }, [code, cdnSource, presetId, seed, templateCode]);

  return (
    <div
      className={`@container flex flex-col h-full min-h-[400px] overflow-hidden bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 ${className}`}
    >
      {/* Compact toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[2.5rem] border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
        {/* Title */}
        <code className="hidden @[440px]:inline text-xs font-mono font-medium text-slate-700 dark:text-slate-300 shrink-0">
          &lt;o-embed&gt;
        </code>

        {/* Preset selector */}
        <select
          aria-label="Select a preset"
          className="flex-1 min-w-0 max-w-[7.5rem] @[480px]:flex-none @[480px]:max-w-[9rem] h-7 [@media(pointer:coarse)]:h-[44px] px-1.5 py-0 leading-normal text-xs border rounded-md bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 cursor-pointer"
          onChange={(e) => handlePresetChange(e.target.value)}
          title="Select a preset"
          value={presetId ?? ""}
        >
          <option disabled value="">
            Custom
          </option>
          {PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.name}
            </option>
          ))}
        </select>

        {/* CDN selector */}
        <select
          aria-label="Select CDN source"
          className="flex-1 min-w-0 max-w-[7.5rem] @[480px]:flex-none @[480px]:max-w-[9rem] h-7 [@media(pointer:coarse)]:h-[44px] px-1.5 py-0 leading-normal text-xs border rounded-md bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 cursor-pointer"
          onChange={(e) =>
            handleCdnSourceChange(e.target.value as SimpleCdnSourceType)
          }
          title="Select CDN source"
          value={cdnSource.type}
        >
          {CDN_OPTIONS.map((type) => (
            <option key={type} value={type}>
              {CDN_SOURCE_LABELS[type]}
            </option>
          ))}
        </select>

        {canReroll && (
          <RerollButton
            className="h-7! [@media(pointer:coarse)]:h-[44px]!"
            onClick={handleReroll}
            variant="sm"
          />
        )}

        <a
          aria-label="Open full Web Component playground"
          className="ml-auto inline-flex items-center justify-center gap-1.5 h-7 px-1.5 [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px] rounded-md text-xs font-medium whitespace-nowrap text-[var(--color-link)] hover:text-[var(--color-link-hover)] hover:bg-slate-200/60 dark:hover:bg-slate-700/60 shrink-0 transition-colors"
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
          <span className="hidden @[415px]:inline">Open</span>
        </a>
      </div>

      {/* Mobile tabs - visible only on small screens */}
      <div
        aria-label="Playground views"
        className="flex sm:hidden border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50"
        role="tablist"
      >
        <TabButton
          active={activeTab === "code"}
          controlsId={`${instanceId}-panel-code`}
          id={`${instanceId}-tab-code`}
          onClick={() => setActiveTab("code")}
          onKeyDown={(e) => handleTabKeyDown(e, "code")}
          tabRef={(el) => {
            tabRefs.current.code = el;
          }}
        >
          Code
        </TabButton>
        <TabButton
          active={activeTab === "preview"}
          controlsId={`${instanceId}-panel-preview`}
          id={`${instanceId}-tab-preview`}
          onClick={() => setActiveTab("preview")}
          onKeyDown={(e) => handleTabKeyDown(e, "preview")}
          tabRef={(el) => {
            tabRefs.current.preview = el;
          }}
        >
          Preview
        </TabButton>
        <TabButton
          active={activeTab === "console"}
          badge={consoleLogs.length}
          controlsId={`${instanceId}-panel-console`}
          id={`${instanceId}-tab-console`}
          onClick={() => setActiveTab("console")}
          onKeyDown={(e) => handleTabKeyDown(e, "console")}
          tabRef={(el) => {
            tabRefs.current.console = el;
          }}
        >
          Console
        </TabButton>
      </div>

      {/* Main content - vertical layout (code top, preview bottom) */}
      <div className="flex-1 flex flex-col min-h-0">
        {/* Code editor pane (top) */}
        <div
          aria-labelledby={isMobileView ? `${instanceId}-tab-code` : undefined}
          className={`
            ${activeTab === "code" ? "flex h-[320px]" : "hidden"}
            sm:flex sm:h-auto min-h-[150px]
            border-b border-slate-200 dark:border-slate-700
            ${codeHeight ? "" : "flex-1"}
          `}
          id={`${instanceId}-panel-code`}
          role={isMobileView ? "tabpanel" : undefined}
          style={
            !isMobileView && codeHeight
              ? { flexShrink: 0, height: codeHeight }
              : undefined
          }
        >
          <CodeEditor
            className="h-full w-full"
            language="html"
            onChange={handleCodeChange}
            value={code}
          />
        </div>

        {/* Preview + Console pane (bottom) */}
        <div
          className={`
            ${activeTab !== "code" ? "flex" : "hidden"}
            sm:flex flex-1 flex-col min-h-[150px]
          `}
        >
          {/* Preview */}
          <div
            aria-labelledby={
              isMobileView ? `${instanceId}-tab-preview` : undefined
            }
            className={`
              ${activeTab === "preview" ? "flex h-[320px]" : "hidden"}
              sm:flex sm:h-auto min-h-[100px]
              ${iframeHeight ? "" : "flex-1"}
            `}
            id={`${instanceId}-panel-preview`}
            role={isMobileView ? "tabpanel" : undefined}
            style={
              !isMobileView && iframeHeight
                ? { flexShrink: 0, height: iframeHeight }
                : undefined
            }
          >
            <PreviewPane
              className="h-full w-full"
              code={stableCode}
              liveCode={code}
              onConsoleMessage={handleConsoleMessage}
              ref={previewRef}
              reloadVersion={reloadVersion}
              wcUrl={cdnUrls.wc}
            />
          </div>

          {/* Console - on mobile shows as tab, on desktop shows collapsed/expanded */}
          <div
            aria-labelledby={
              isMobileView ? `${instanceId}-tab-console` : undefined
            }
            className={`
              ${activeTab === "console" ? "flex h-[320px]" : "hidden"}
              sm:flex sm:h-auto sm:flex-none
            `}
            id={`${instanceId}-panel-console`}
            role={isMobileView ? "tabpanel" : undefined}
          >
            <ConsoleOutput
              className={`w-full ${isMobileView ? "h-full" : isConsoleOpen ? "h-[120px]" : ""}`}
              collapsible={!isMobileView}
              isOpen={isMobileView ? activeTab === "console" : isConsoleOpen}
              logs={consoleLogs}
              onClear={handleClearConsole}
              onToggle={handleConsoleToggle}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
