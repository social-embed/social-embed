import { useState } from "react";

type RerollButtonProps = {
  /** Size variant: xxs (20px), xs (22px), sm (24px), md (32px), lg (36px), xl (40px), xxl (44px), xxxl (48px) */
  variant?: "xxs" | "xs" | "sm" | "md" | "lg" | "xl" | "xxl" | "xxxl";
  /** Show "Reroll" label (default: false) */
  showLabel?: boolean;
  /** Whether to play the animation on initial mount (default: false) */
  animateOnMount?: boolean;
  onClick?: () => void;
  className?: string;
};

// Restrained flat control matching toolbar chrome while preserving the intentional 🎲 dice icon
const baseClasses =
  "flex cursor-pointer select-none items-center justify-center border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 font-medium text-slate-700 dark:text-slate-200 transition-colors hover:bg-slate-100 hover:border-slate-400 dark:hover:bg-slate-700 dark:hover:border-slate-500 motion-safe:active:scale-95 min-h-[24px] min-w-[24px] [@media(pointer:coarse)]:min-h-[44px] [@media(pointer:coarse)]:min-w-[44px]";

// Size classes: height and text size (radius depends on context)
const sizeClasses = {
  lg: "h-9 text-sm", // 36px
  md: "h-8 text-sm", // 32px
  sm: "h-6 text-xs", // 24px
  xl: "h-10 text-base", // 40px
  xs: "h-[22px] text-[11px]", // 22px
  xxl: "h-11 text-lg", // 44px
  xxs: "h-5 text-[11px]", // 20px
  xxxl: "h-12 text-xl", // 48px
};

// With label: padding + gap + radius (radius grows with size)
const withLabelClasses = {
  lg: "gap-2 px-4 rounded-lg",
  md: "gap-1.5 px-3 rounded-lg",
  sm: "gap-1 px-2 rounded-md",
  xl: "gap-2 px-4 rounded-lg",
  xs: "gap-1 px-1.5 rounded-sm",
  xxl: "gap-2 px-5 rounded-lg",
  xxs: "gap-1 px-1.5 rounded-sm",
  xxxl: "gap-2 px-5 rounded-lg",
};

// Icon-only: square + capped radius (icon stays dominant at larger sizes)
const iconOnlyClasses = {
  lg: "aspect-square rounded-lg",
  md: "aspect-square rounded-lg",
  sm: "aspect-square rounded-md",
  xl: "aspect-square rounded-lg",
  xs: "aspect-square rounded-sm",
  xxl: "aspect-square rounded-md", // capped
  xxs: "aspect-square rounded-sm",
  xxxl: "aspect-square rounded-md", // capped
};

export function RerollButton({
  variant = "md",
  showLabel = false,
  animateOnMount = false,
  onClick,
  className = "",
}: RerollButtonProps) {
  const shouldShowLabel = showLabel;

  // null = not yet clicked (no animation unless animateOnMount)
  // 0+ = clicked, animate on each increment
  const [rerollKey, setRerollKey] = useState<number | null>(
    animateOnMount ? 0 : null,
  );

  const handleClick = () => {
    onClick?.();
    setRerollKey((k) => (k ?? 0) + 1);
  };

  const shouldAnimate = rerollKey !== null;
  const spinClass = shouldAnimate
    ? "motion-safe:animate-[spin-dice_0.3s_ease-out]"
    : "";

  // Icon-only: square. With label: padded rectangle.
  const layoutClass = shouldShowLabel
    ? withLabelClasses[variant]
    : iconOnlyClasses[variant];

  // Put key only on the inner icon span so clicking never unmounts the <button> or drops keyboard focus
  return (
    <button
      aria-label={shouldShowLabel ? undefined : "Reroll"}
      className={`${baseClasses} ${sizeClasses[variant]} ${layoutClass} ${className}`}
      onClick={handleClick}
      title="Reroll"
      type="button"
    >
      <span
        aria-hidden="true"
        className={`inline-block ${spinClass}`}
        key={rerollKey ?? "initial"}
      >
        🎲
      </span>
      {shouldShowLabel && "Reroll"}
    </button>
  );
}
