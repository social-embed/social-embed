import {
  type ClipboardEvent,
  type KeyboardEvent,
  useEffect,
  useRef,
} from "react";

interface UrlInputProps {
  /** Current URL value */
  value: string;
  /** Called when URL changes */
  onChange: (url: string) => void;
  /** Called when Enter is pressed or paste occurs */
  onSubmit?: () => void;
  /** Placeholder text */
  placeholder?: string;
  /** Additional CSS classes */
  className?: string;
  /** Disable the input */
  disabled?: boolean;
}

/**
 * URL input field with paste detection and keyboard shortcuts.
 * Automatically triggers onSubmit when pasting a URL or pressing Enter.
 */
export function UrlInput({
  value,
  onChange,
  onSubmit,
  placeholder = "Paste a media URL (YouTube, Vimeo, Spotify, etc.)",
  className = "",
  disabled = false,
}: UrlInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const submitTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Cleanup timeout on unmount to prevent memory leak
  useEffect(() => {
    return () => {
      if (submitTimeoutRef.current) {
        clearTimeout(submitTimeoutRef.current);
      }
    };
  }, []);

  const handlePaste = (e: ClipboardEvent<HTMLInputElement>) => {
    // Get pasted text and update value
    const pastedText = e.clipboardData.getData("text");
    if (pastedText) {
      // Let the paste happen naturally, then trigger submit
      submitTimeoutRef.current = setTimeout(() => {
        onSubmit?.();
      }, 0);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSubmit?.();
    }
    if (e.key === "Escape") {
      inputRef.current?.blur();
    }
  };

  const handleClear = () => {
    onChange("");
    inputRef.current?.focus();
  };

  return (
    <div className={`relative ${className}`}>
      <input
        aria-label="URL input"
        className={`
          w-full h-9 [@media(pointer:coarse)]:h-auto [@media(pointer:coarse)]:min-h-[44px] px-3 py-2 text-sm rounded-lg border
          transition-colors
          bg-white dark:bg-slate-800
          text-slate-900 dark:text-slate-100
          border-slate-300 dark:border-slate-600
          placeholder:text-slate-500 dark:placeholder:text-slate-400
          hover:border-slate-400 dark:hover:border-slate-500
          focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--focus-ring)]
          disabled:opacity-50 disabled:cursor-not-allowed
          ${value ? "pr-9 [@media(pointer:coarse)]:pr-12" : ""}
        `}
        disabled={disabled}
        inputMode="url"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onPaste={handlePaste}
        placeholder={placeholder}
        ref={inputRef}
        spellCheck={false}
        type="text"
        value={value}
      />

      {/* Clear button */}
      {value && !disabled && (
        <button
          aria-label="Clear URL"
          className="absolute right-1.5 [@media(pointer:coarse)]:right-0.5 top-1/2 -translate-y-1/2 h-7 w-7 [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px] inline-flex items-center justify-center rounded-md border-0 bg-transparent transition-colors cursor-pointer text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100"
          onClick={handleClear}
          title="Clear"
          type="button"
        >
          <svg
            aria-hidden="true"
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              d="M6 18L18 6M6 6l12 12"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
            />
          </svg>
        </button>
      )}
    </div>
  );
}
