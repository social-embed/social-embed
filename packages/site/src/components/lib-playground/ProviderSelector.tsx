import {
  getProviderDisplayInfo,
  getProviderFilterOptions,
  type ProviderFilter,
} from "./constants";

interface ProviderSelectorProps {
  /** Currently selected provider filter */
  value: ProviderFilter;
  /** Called when selection changes */
  onChange: (provider: ProviderFilter) => void;
  /** Additional CSS classes */
  className?: string;
  /** Disable the selector */
  disabled?: boolean;
}

/**
 * Dropdown selector for filtering by provider type.
 * Allows selecting 'all' or a specific provider.
 */
export function ProviderSelector({
  value,
  onChange,
  className = "",
  disabled = false,
}: ProviderSelectorProps) {
  const options = getProviderFilterOptions();
  const currentInfo = getProviderDisplayInfo(value);

  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <select
        aria-label="Select provider filter"
        className={`
          appearance-none
          h-7 [@media(pointer:coarse)]:h-[44px] pl-2.5 pr-7 py-0 leading-normal text-xs rounded-md border
          transition-colors cursor-pointer select-none
          bg-white dark:bg-slate-800
          text-slate-700 dark:text-slate-200
          border-slate-300 dark:border-slate-600
          hover:border-slate-400 dark:hover:border-slate-500
          focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]
          disabled:opacity-50 disabled:cursor-not-allowed
        `}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as ProviderFilter)}
        title={`Filter: ${currentInfo.name}`}
        value={value}
      >
        {options.map((provider) => {
          const info = getProviderDisplayInfo(provider);
          return (
            <option key={provider} value={provider}>
              {info.name}
            </option>
          );
        })}
      </select>
      <span
        className={`pointer-events-none absolute inset-y-0 right-2 flex items-center text-slate-500 dark:text-slate-400 ${disabled ? "opacity-50" : ""}`}
      >
        <svg
          aria-hidden="true"
          className="h-3 w-3"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.75}
          viewBox="0 0 16 16"
        >
          <path d="m4 6 4 4 4-4" />
        </svg>
      </span>
    </div>
  );
}
