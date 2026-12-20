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
    <div className={`inline-flex ${className}`}>
      <select
        aria-label="Select provider filter"
        className={`
          h-7 [@media(pointer:coarse)]:h-[44px] px-2.5 py-0 leading-normal text-xs rounded-md border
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
    </div>
  );
}
