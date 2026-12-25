/// <reference types="vitest/config" />
import { getViteConfig } from "astro/config";
import { viteMdxMergeHeadings } from "./plugins/vite-plugin-mdx-merge-headings";

// Use getViteConfig for Astro component testing support with AstroContainer
export default getViteConfig({
  define: {
    // Build-time globals needed by cdnSources.ts
    __GIT_BRANCH__: JSON.stringify("test-branch"),
  },
  // Vite 8 transforms JSX with Oxc (not esbuild); configure Oxc's JSX
  // runtime so the React component tests compile.
  oxc: {
    jsx: { runtime: "automatic" },
  },
  plugins: [
    viteMdxMergeHeadings(),
    {
      load(id) {
        if (id === "\0virtual:local-cdn-urls") {
          return `export const LOCAL_CDN_URLS = { lib: "/cdn/lib.js", wc: "/cdn/o-embed.js" };`;
        }
        return null;
      },
      name: "local-cdn-urls-stub",
      resolveId(id) {
        if (id === "virtual:local-cdn-urls") return "\0virtual:local-cdn-urls";
        return null;
      },
    },
  ],
  test: {
    // happy-dom provides DOM APIs for React component tests
    environment: "happy-dom",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "plugins/**/*.test.ts"],
    // Absolute: knip >= 6.40 misreports a relative setupFiles path.
    setupFiles: [new URL("./vitest.setup.ts", import.meta.url).pathname],
  },
});
