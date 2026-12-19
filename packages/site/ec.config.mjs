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
    codeFontSize: "0.875rem",
    codePaddingBlock: "1rem",
    codePaddingInline: "1rem",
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
