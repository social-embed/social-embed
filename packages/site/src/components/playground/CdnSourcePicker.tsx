import { useCallback, useEffect, useRef, useState } from "react";
import {
  CDN_SOURCE_DESCRIPTIONS,
  CDN_SOURCE_LABELS,
  type CdnSource,
  type CdnSourceType,
  getCdnUrls,
} from "../../lib/cdnSources";

interface CdnSourcePickerProps {
  value: CdnSource;
  onChange: (source: CdnSource) => void;
  className?: string;
}

const SOURCE_TYPES: CdnSourceType[] = [
  "local",
  "cdn-dev",
  "esm-sh-gh",
  "esm-sh",
  "unpkg",
  "jsdelivr",
  "custom",
];

function CopyIcon({ copied }: { copied: boolean }) {
  if (copied) {
    return (
      <svg
        aria-hidden="true"
        className="h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        viewBox="0 0 24 24"
      >
        <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  return (
    <svg
      aria-hidden="true"
      className="h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      viewBox="0 0 24 24"
    >
      <rect height="13" rx="2" width="13" x="9" y="9" />
      <path
        d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * CDN source selector for switching between local and CDN builds.
 */
export function CdnSourcePicker({
  value,
  onChange,
  className = "",
}: CdnSourcePickerProps) {
  // Remembers the last custom URL while another source is selected; while
  // "custom" is selected the parent's value is the source of truth.
  const [customUrl, setCustomUrl] = useState(
    value.type === "custom" ? value.url : "",
  );

  const handleSourceChange = (type: CdnSourceType) => {
    if (type === "custom") {
      onChange({ type: "custom", url: customUrl || "" });
    } else {
      onChange({ type });
    }
  };

  const handleCustomUrlChange = (url: string) => {
    setCustomUrl(url);
    if (value.type === "custom") {
      onChange({ type: "custom", url });
    }
  };

  const urls = getCdnUrls(value);

  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleCopyUrl = useCallback(async () => {
    if (!urls.wc.trim()) return;
    try {
      await navigator.clipboard.writeText(urls.wc);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy CDN URL:", err);
    }
  }, [urls.wc]);

  return (
    <div
      className={`flex min-w-0 max-w-full flex-wrap items-center gap-2 ${className}`}
    >
      {/* Source type dropdown */}
      <select
        aria-label="CDN source"
        className="h-7 shrink-0 whitespace-nowrap [@media(pointer:coarse)]:h-[44px] px-2.5 py-0 leading-normal text-xs border rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600 cursor-pointer select-none"
        onChange={(e) => handleSourceChange(e.target.value as CdnSourceType)}
        value={value.type}
      >
        {SOURCE_TYPES.map((type) => (
          <option key={type} title={CDN_SOURCE_DESCRIPTIONS[type]} value={type}>
            {CDN_SOURCE_LABELS[type]}
          </option>
        ))}
      </select>

      {/* Custom URL input */}
      {value.type === "custom" && (
        <input
          aria-label="Custom CDN URL"
          className="flex-1 min-w-[180px] h-7 [@media(pointer:coarse)]:min-h-[44px] px-2 py-1 text-xs border rounded bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600"
          onChange={(e) => handleCustomUrlChange(e.target.value)}
          placeholder="https://esm.sh/@social-embed/wc"
          type="text"
          value={value.url}
        />
      )}

      {/* Resolved URL display */}
      <div className="flex min-w-0 flex-1 items-center sm:justify-end gap-1.5">
        {urls.wc.trim() && (
          <code className="truncate rounded bg-slate-200/80 px-1.5 py-0.5 text-xs text-slate-700 dark:bg-slate-700 dark:text-slate-200 font-mono">
            {urls.wc}
          </code>
        )}
        <button
          aria-label={copied ? "Copied CDN URL" : "Copy CDN URL"}
          className={`h-7 w-7 [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px] shrink-0 inline-flex items-center justify-center rounded border-0 bg-transparent cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
            copied
              ? "text-green-700 dark:text-green-400"
              : "text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-slate-100"
          }`}
          disabled={!urls.wc.trim()}
          onClick={() => {
            void handleCopyUrl();
          }}
          title="Copy CDN URL"
          type="button"
        >
          <CopyIcon copied={copied} />
          <span aria-live="polite" className="sr-only">
            {copied ? "Copied CDN URL" : ""}
          </span>
        </button>
      </div>
    </div>
  );
}
