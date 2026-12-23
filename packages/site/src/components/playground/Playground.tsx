import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type CdnSource, getCdnUrls } from "../../lib/cdnSources";
import { copyToClipboard } from "../../lib/clipboard";
import {
  DEFAULT_STATE,
  getStateFromUrl,
  type PlaygroundState,
  updateUrlWithState,
} from "../../lib/playgroundState";
import { generateSeed } from "../../lib/seededRng";
import { CdnSourcePicker } from "./CdnSourcePicker";
import { CodeEditor } from "./CodeEditor";
import { ConsoleOutput } from "./ConsoleOutput";
import {
  type ConsoleEntry,
  PreviewPane,
  type PreviewPaneHandle,
} from "./PreviewPane";
import { DEFAULT_PRESET, getPresetById, PRESETS, type Preset } from "./presets";
import { RerollButton } from "./RerollButton";
import { applySeededUrls, canRandomize } from "./urlReplacer";

/**
 * Main playground component that orchestrates all playground features.
 */
export function Playground() {
  const [state, setState] = useState<PlaygroundState>(() => {
    // Initialize from URL or default
    const urlState = getStateFromUrl();

    // Case 1: Preset + seed → compute display code from preset + seed
    if (urlState.presetId && urlState.seed) {
      const preset = getPresetById(urlState.presetId);
      if (preset) {
        const { html } = applySeededUrls(preset.code, urlState.seed);
        return {
          ...urlState,
          code: html, // Display code (seeded)
          templateCode: preset.code, // Template = preset code
        };
      }
    }

    // Case 1b: Seed only (no presetId) → assume default preset + seed
    // This happens when default preset was rerolled (we don't store presetId for default)
    if (
      urlState.seed &&
      !urlState.presetId &&
      urlState.code === DEFAULT_STATE.code
    ) {
      const { html } = applySeededUrls(DEFAULT_PRESET.code, urlState.seed);
      return {
        ...urlState,
        code: html, // Display code (seeded)
        presetId: DEFAULT_PRESET.id, // Set the preset ID
        templateCode: DEFAULT_PRESET.code, // Template = default preset code
      };
    }

    // Case 2: Template (custom code) + seed → compute display from template + seed
    if (urlState.seed && urlState.code !== DEFAULT_STATE.code) {
      // urlState.code here is the template (stored as 'c' in URL)
      const template = urlState.code;
      const { html } = applySeededUrls(template, urlState.seed);
      return {
        ...urlState,
        code: html, // Display code (seeded)
        templateCode: template, // Preserve original template
      };
    }

    // Case 3: Preset without seed
    if (urlState.presetId) {
      const preset = getPresetById(urlState.presetId);
      if (preset) {
        return { ...urlState, code: preset.code };
      }
    }

    // Case 4: Custom code or default
    return urlState.code !== DEFAULT_STATE.code
      ? urlState
      : {
          ...DEFAULT_STATE,
          code: DEFAULT_PRESET.code,
          presetId: DEFAULT_PRESET.id,
        };
  });

  const [consoleLogs, setConsoleLogs] = useState<ConsoleEntry[]>([]);
  const [stableCode, setStableCode] = useState(state.code);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const previewRef = useRef<PreviewPaneHandle>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasReactivelyMutatedRef = useRef(false);
  const [isConsoleOpen, setIsConsoleOpen] = useState(() => {
    // Default: open on desktop (md: 768px+), closed on mobile
    if (typeof window !== "undefined") {
      return window.matchMedia("(min-width: 768px)").matches;
    }
    return true; // SSR fallback
  });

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

  useEffect(() => {
    if (!copiedHtml) return;
    const timer = setTimeout(() => setCopiedHtml(false), 2000);
    return () => clearTimeout(timer);
  }, [copiedHtml]);

  // Update URL when state changes
  useEffect(() => {
    updateUrlWithState(state);
  }, [state]);

  // Get CDN URLs based on source
  const cdnUrls = useMemo(() => getCdnUrls(state.cdnSource), [state.cdnSource]);

  // Handlers
  const handleCodeChange = useCallback(
    (code: string) => {
      // User edited the display code - clear seed, their edit becomes the template
      setState((prev) => ({
        ...prev,
        code,
        presetId: undefined,
        seed: undefined, // Clear seed - manual edit takes precedence
        templateCode: undefined, // Their edit IS the new template
      }));
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null;
        commitPreviewCode(code);
      }, 500);
    },
    [commitPreviewCode],
  );

  const handleCdnSourceChange = useCallback((cdnSource: CdnSource) => {
    setState((prev) => ({ ...prev, cdnSource }));
    setConsoleLogs([]); // Clear console on CDN change
  }, []);

  const handlePresetChange = useCallback(
    (preset: Preset) => {
      setState((prev) => ({
        ...prev,
        code: preset.code,
        presetId: preset.id,
        seed: undefined, // Clear any previous seed
        templateCode: undefined, // Will be derived from presetId
      }));
      setConsoleLogs([]); // Clear console on preset change
      commitPreviewCode(preset.code);
    },
    [commitPreviewCode],
  );

  const handleConsoleMessage = useCallback((entry: ConsoleEntry) => {
    setConsoleLogs((prev) => [...prev, entry]);
  }, []);

  const handleClearConsole = useCallback(() => {
    setConsoleLogs([]);
  }, []);

  // Copy runnable HTML with {{WC_URL}} substituted for a public CDN URL
  const handleCopyHtml = useCallback(async () => {
    const exportUrl =
      state.cdnSource.type === "local" || !cdnUrls.wc.trim()
        ? "https://esm.sh/@social-embed/wc"
        : cdnUrls.wc;
    const resolvedHtml = state.code.replace(/\{\{WC_URL\}\}/g, exportUrl);
    const result = await copyToClipboard(resolvedHtml);
    if (result.success) {
      setCopiedHtml(true);
    }
  }, [state.code, state.cdnSource.type, cdnUrls.wc]);

  // Reroll handler - generates new seed and updates URLs
  const handleReroll = useCallback(() => {
    // Get template (preset code, existing template, or current code)
    const template =
      state.templateCode ??
      (state.presetId ? getPresetById(state.presetId)?.code : undefined) ??
      state.code;

    // Retry briefly so multi-URL pools avoid picking the currently displayed URL.
    let newSeed = generateSeed();
    let result = applySeededUrls(template, newSeed);
    for (
      let attempt = 0;
      attempt < 5 && result.html === state.code;
      attempt++
    ) {
      newSeed = generateSeed();
      result = applySeededUrls(template, newSeed);
    }

    const { html, updates } = result;
    const hadPendingDebounce = debounceTimerRef.current !== null;

    setState((prev) => ({
      ...prev,
      code: html, // Display code for editor
      seed: newSeed,
      templateCode: template, // Preserve template for URL encoding
    }));

    if (hadPendingDebounce) {
      commitPreviewCode(html);
      return;
    }

    if (html === state.code) {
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
  }, [state.code, state.templateCode, state.presetId, commitPreviewCode]);

  // Check if current code can be randomized
  const canReroll = useMemo(() => canRandomize(state.code), [state.code]);

  return (
    <div className="flex flex-col min-h-full md:h-full md:min-h-0">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 p-2 border-b border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60">
        {/* Preset selector */}
        <div className="flex items-center gap-2">
          <label
            className="text-xs font-medium text-slate-600 dark:text-slate-300 select-none"
            htmlFor="wc-playground-preset"
          >
            Preset:
          </label>
          <select
            className="h-7 [@media(pointer:coarse)]:h-[44px] px-2.5 py-0 leading-normal text-xs border rounded-md bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 cursor-pointer select-none"
            id="wc-playground-preset"
            onChange={(e) => {
              const preset = getPresetById(e.target.value);
              if (preset) handlePresetChange(preset);
            }}
            value={state.presetId ?? ""}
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
        </div>

        {/* Reroll button */}
        {canReroll && (
          <RerollButton
            className="h-7! [@media(pointer:coarse)]:h-[44px]!"
            onClick={handleReroll}
            variant="sm"
          />
        )}

        {/* Copy runnable HTML */}
        <button
          className={`h-7 [@media(pointer:coarse)]:min-h-[44px] px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer select-none inline-flex items-center gap-1.5 ${
            copiedHtml
              ? "bg-green-50 dark:bg-green-950/50 text-green-700 dark:text-green-300 border-green-300 dark:border-green-700"
              : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-slate-400 dark:hover:border-slate-500"
          }`}
          onClick={() => {
            void handleCopyHtml();
          }}
          title="Copy standalone HTML with a public CDN script URL"
          type="button"
        >
          {copiedHtml ? "Copied HTML" : "Copy HTML"}
          <span aria-live="polite" className="sr-only">
            {copiedHtml ? "Standalone HTML copied to clipboard" : ""}
          </span>
        </button>

        {/* CDN source picker */}
        <div className="basis-full sm:basis-auto sm:flex-1 min-w-0 sm:min-w-[260px]">
          <CdnSourcePicker
            onChange={handleCdnSourceChange}
            value={state.cdnSource}
          />
        </div>

        {/* More sandboxes link */}
        <a
          className="h-7 [@media(pointer:coarse)]:min-h-[44px] px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer select-none inline-flex items-center gap-1 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 hover:border-slate-400 dark:hover:border-slate-500 no-underline"
          href="/wc/playground/external/"
        >
          More sandboxes
          <span aria-hidden="true">&rarr;</span>
        </a>
      </div>

      {/* Main content - responsive layout */}
      <div className="flex-1 flex flex-col md:flex-row min-h-0">
        {/* Editor pane */}
        <div className="flex-1 min-h-[220px] md:min-h-0 md:w-1/2 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-700">
          <CodeEditor
            className="h-full"
            language="html"
            onChange={handleCodeChange}
            value={state.code}
          />
        </div>

        {/* Preview + Console pane */}
        <div className="flex-1 flex flex-col min-h-[260px] md:min-h-0 md:w-1/2">
          {/* Preview */}
          <div className="flex-1 min-h-[260px] md:min-h-[180px]">
            <PreviewPane
              className="h-full"
              code={stableCode}
              liveCode={state.code}
              onConsoleMessage={handleConsoleMessage}
              ref={previewRef}
              reloadVersion={reloadVersion}
              wcUrl={cdnUrls.wc}
            />
          </div>

          {/* Console output */}
          <ConsoleOutput
            className={isConsoleOpen ? "h-[150px] shrink-0" : "shrink-0"}
            isOpen={isConsoleOpen}
            logs={consoleLogs}
            onClear={handleClearConsole}
            onToggle={() => setIsConsoleOpen((prev) => !prev)}
          />
        </div>
      </div>
    </div>
  );
}
