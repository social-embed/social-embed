import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";

export interface ConsoleEntry {
  id: string;
  type: "log" | "warn" | "error" | "info";
  args: string[];
  timestamp: number;
}

interface PreviewPaneProps {
  code: string;
  liveCode?: string;
  reloadVersion?: number;
  wcUrl: string;
  onConsoleMessage?: (entry: ConsoleEntry) => void;
  className?: string;
}

export interface PreviewPaneHandle {
  /** Update an attribute on elements matching the selector without full reload. Returns false if the iframe is not yet loaded. */
  updateAttribute: (
    selector: string,
    attribute: string,
    value: string,
  ) => boolean;
}

/**
 * Generate the console capture script to inject into the iframe.
 */
function getConsoleCaptureScript(): string {
  return `
<script>
(function() {
  const originalConsole = {
    log: console.log.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console),
    info: console.info.bind(console),
  };

  ['log', 'warn', 'error', 'info'].forEach(method => {
    console[method] = (...args) => {
      originalConsole[method](...args);
      try {
        parent.postMessage({
          type: 'console',
          method,
          args: args.map(arg => {
            try {
              if (typeof arg === 'object') {
                return JSON.stringify(arg, null, 2);
              }
              return String(arg);
            } catch {
              return String(arg);
            }
          }),
          timestamp: Date.now(),
        }, '*');
      } catch (e) {
        originalConsole.error('Console capture error:', e);
      }
    };
  });

  window.onerror = (message, source, lineno, colno, error) => {
    parent.postMessage({
      type: 'console',
      method: 'error',
      args: [\`Error: \${message} (line \${lineno})\`],
      timestamp: Date.now(),
    }, '*');
    return false;
  };

  window.onunhandledrejection = (event) => {
    parent.postMessage({
      type: 'console',
      method: 'error',
      args: [\`Unhandled Promise: \${event.reason}\`],
      timestamp: Date.now(),
    }, '*');
  };

  // Listen for reactive attribute updates from parent
  window.addEventListener('message', (e) => {
    if (e.data?.type === 'social-embed:updateAttribute') {
      const { selector, attribute, value } = e.data;
      const elements = document.querySelectorAll(selector);
      elements.forEach(el => el.setAttribute(attribute, value));
    }
  });
})();
</script>`;
}

/**
 * Generate the full srcdoc HTML with WC URL replaced, theme-matched surface defaults,
 * and console capture script injected.
 */
export function generateSrcdoc(
  code: string,
  wcUrl: string,
  isDark: boolean,
): string {
  // Replace {{WC_URL}} placeholder with actual WC URL
  let processedCode = code.replace(/\{\{WC_URL\}\}/g, wcUrl);

  // Zero-specificity surface default prevents a white iframe flash in dark mode
  // and scales default <o-embed> players down in narrow preview panes while
  // allowing any CSS in the user's snippet to override freely.
  const responsiveOEmbed =
    ':where(o-embed:not([width]):not([height]):not([url*="spotify" i]):not([url*="youtube.com/shorts/" i])){display:block;container-type:inline-size;--social-embed-iframe-width:min(100cqi,560px);--social-embed-iframe-height:calc(min(100cqi,560px)*9/16);}';
  const themeStyle = isDark
    ? `<style>:where(html){color-scheme:dark;background:#0f172a;color:#f1f5f9;}${responsiveOEmbed}</style>`
    : `<style>:where(html){color-scheme:light;background:#ffffff;color:#0f172a;}${responsiveOEmbed}</style>`;

  // Inject console capture script + theme default after <head> tag
  const injectedHead = `${themeStyle}\n${getConsoleCaptureScript()}`;

  if (processedCode.includes("<head>")) {
    processedCode = processedCode.replace("<head>", `<head>\n${injectedHead}`);
  } else if (processedCode.includes("<body>")) {
    processedCode = processedCode.replace("<body>", `<body>\n${injectedHead}`);
  } else {
    // Fallback: prepend
    processedCode = `${injectedHead}\n${processedCode}`;
  }

  return processedCode;
}

/**
 * Sandboxed iframe preview for the playground.
 */
export const PreviewPane = forwardRef<PreviewPaneHandle, PreviewPaneProps>(
  function PreviewPane(
    {
      code,
      liveCode,
      reloadVersion = 0,
      wcUrl,
      onConsoleMessage,
      className = "",
    },
    ref,
  ) {
    const iframeRef = useRef<HTMLIFrameElement>(null);
    const loadedKeyRef = useRef<string | null>(null);
    const [isDark, setIsDark] = useState(() =>
      typeof document !== "undefined"
        ? document.documentElement.dataset.theme === "dark"
        : false,
    );

    useEffect(() => {
      if (typeof document === "undefined") return;
      const syncTheme = () => {
        setIsDark(document.documentElement.dataset.theme === "dark");
      };
      syncTheme();
      const observer = new MutationObserver(syncTheme);
      observer.observe(document.documentElement, {
        attributeFilter: ["data-theme"],
        attributes: true,
      });
      return () => observer.disconnect();
    }, []);

    // Regenerate srcdoc from liveCode whenever code, CDN, theme, or reloadVersion
    // changes, while reactive rerolls mutate only liveCode without reloading.
    const [snapshot, setSnapshot] = useState(() => ({
      isDark,
      reloadVersion,
      renderedCode: liveCode ?? code,
      triggerCode: code,
      wcUrl,
    }));

    if (
      snapshot.triggerCode !== code ||
      snapshot.wcUrl !== wcUrl ||
      snapshot.isDark !== isDark ||
      snapshot.reloadVersion !== reloadVersion
    ) {
      setSnapshot({
        isDark,
        reloadVersion,
        renderedCode: liveCode ?? code,
        triggerCode: code,
        wcUrl,
      });
    }

    const srcdoc = useMemo(
      () =>
        generateSrcdoc(snapshot.renderedCode, snapshot.wcUrl, snapshot.isDark),
      [snapshot.renderedCode, snapshot.wcUrl, snapshot.isDark],
    );
    const srcdocKey = `${reloadVersion}\0${srcdoc}`;

    // Expose updateAttribute method to parent via ref
    const updateAttribute = useCallback(
      (selector: string, attribute: string, value: string): boolean => {
        const win = iframeRef.current?.contentWindow;
        if (!win || loadedKeyRef.current !== srcdocKey) {
          return false;
        }
        win.postMessage(
          {
            attribute,
            selector,
            type: "social-embed:updateAttribute",
            value,
          },
          "*",
        );
        return true;
      },
      [srcdocKey],
    );

    useImperativeHandle(ref, () => ({ updateAttribute }), [updateAttribute]);

    // Listen for postMessage from iframe
    const handleMessage = useCallback(
      (event: MessageEvent) => {
        // Only accept messages from our iframe
        if (event.source !== iframeRef.current?.contentWindow) {
          return;
        }

        const data = event.data;
        if (data?.type === "console" && onConsoleMessage) {
          const entryId =
            typeof crypto !== "undefined" &&
            typeof crypto.randomUUID === "function"
              ? crypto.randomUUID()
              : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
          onConsoleMessage({
            args: data.args,
            id: entryId,
            timestamp: data.timestamp,
            type: data.method,
          });
        }
      },
      [onConsoleMessage],
    );

    useEffect(() => {
      window.addEventListener("message", handleMessage);
      return () => window.removeEventListener("message", handleMessage);
    }, [handleMessage]);

    return (
      <div
        className={`relative flex flex-col h-full bg-white dark:bg-slate-900 ${className}`}
      >
        <iframe
          allow="fullscreen; encrypted-media; picture-in-picture"
          className="flex-1 min-h-[260px] md:min-h-0 w-full border-0"
          key={reloadVersion}
          onLoad={() => {
            loadedKeyRef.current = srcdocKey;
          }}
          ref={iframeRef}
          sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
          srcDoc={srcdoc}
          title="Preview"
        />
      </div>
    );
  },
);
