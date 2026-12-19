import { defineEcConfig } from "astro-expressive-code";

/**
 * Expressive Code options live here rather than inline in astro.config.ts so
 * the `<Code>` component pass can load `themeCssSelector` (a function) without
 * JSON serialization failure.
 */
export default defineEcConfig({
  styleOverrides: {
    borderRadius: "0.5rem",
    codeFontFamily: "var(--font-mono)",
    codeFontSize: "clamp(0.75rem, 0.7rem + 0.25vw, 0.875rem)",
    codePaddingBlock: "clamp(0.75rem, 0.65rem + 0.4vw, 1rem)",
    codePaddingInline: "clamp(0.75rem, 0.6rem + 0.6vw, 1rem)",
    frames: {
      inlineButtonBorderOpacity: "0",
      shadowColor: "transparent",
    },
  },
  tabWidth: 0,
  themeCssSelector: (theme) => `[data-theme="${theme.type}"]`,
  themes: ["github-dark", "github-light"],
  useDarkModeMediaQuery: false,
});
