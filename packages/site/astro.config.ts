import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { satteri } from "@astrojs/markdown-satteri";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import tailwindcss from "@tailwindcss/vite";
import type { ViteUserConfig } from "astro";
import { defineConfig, fontProviders } from "astro/config";
import expressiveCode from "astro-expressive-code";
import { apiLinkCheckIntegration } from "./plugins/astro-api-link-check";
import { codeStylesheetIntegration } from "./plugins/astro-code-stylesheet";
import { examplesEmbedIntegration } from "./plugins/astro-examples-embed";
import { markdownTwinsIntegration } from "./plugins/astro-markdown-twins";
import { pagefindIntegration } from "./plugins/astro-pagefind-integration";
import { siteLinkCheckIntegration } from "./plugins/astro-site-link-check";
import { pageHeads } from "./plugins/astro-sitemap-heads";
import { satteriApiLinks } from "./plugins/satteri-api-links";
import { satteriHeadingAnchors } from "./plugins/satteri-heading-anchors";
import { satteriMermaidCodeBlocks } from "./plugins/satteri-mermaid-code-blocks";
import { satteriSkipFirstHeading } from "./plugins/satteri-skip-first-heading";
import { satteriTableWrapper } from "./plugins/satteri-table-wrapper";
import { localCdnPlugin } from "./plugins/vite-plugin-local-cdn";
import { viteMdxMergeHeadings } from "./plugins/vite-plugin-mdx-merge-headings";

/**
 * Get current git branch for esm.sh GitHub URLs.
 * Safe: uses execFileSync (no shell), no user input.
 */
function getGitBranch(): string {
  try {
    return execFileSync("git", ["rev-parse", "--abbrev-ref", "HEAD"], {
      encoding: "utf-8",
    }).trim();
  } catch {
    return "master";
  }
}

type VitePlugin = NonNullable<ViteUserConfig["plugins"]>[number];
const tailwindPlugin = tailwindcss() as unknown as VitePlugin;
const localCdn = localCdnPlugin() as unknown as VitePlugin;
const mdxMergeHeadings = viteMdxMergeHeadings() as unknown as VitePlugin;

const siteUrl = process.env.SOCIAL_EMBED_SITE ?? "https://social-embed.org";
const heads = pageHeads(siteUrl);

// https://astro.build/config
export default defineConfig({
  // Fonts API (graduated from experimental in Astro 6.0.4)
  fonts: [
    // IBM Plex Sans
    {
      cssVariable: "--font-ibm-plex-sans",
      display: "block",
      fallbacks: [
        "ui-sans-serif",
        "Apple Color Emoji",
        "Segoe UI Emoji",
        "Segoe UI Symbol",
        "system-ui",
      ],
      name: "IBM Plex Sans",
      optimizedFallbacks: true,
      options: {
        variants: [
          {
            src: [
              {
                url: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2",
              },
            ],
            style: "normal",
            weight: "400",
          },
          {
            src: [
              {
                url: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-italic.woff2",
              },
            ],
            style: "italic",
            weight: "400",
          },
          {
            src: [
              {
                url: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2",
              },
            ],
            style: "normal",
            weight: "500",
          },
          {
            src: [
              {
                url: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2",
              },
            ],
            style: "normal",
            weight: "600",
          },
          {
            src: [
              {
                url: "../../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-700-normal.woff2",
              },
            ],
            style: "normal",
            weight: "700",
          },
        ],
      },
      provider: fontProviders.local(),
    },
    // IBM Plex Mono
    {
      cssVariable: "--font-ibm-plex-mono",
      display: "block",
      fallbacks: ["ui-monospace", "monospace"],
      name: "IBM Plex Mono",
      optimizedFallbacks: true,
      options: {
        variants: [
          {
            src: [
              {
                url: "../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
              },
            ],
            style: "normal",
            weight: "400",
          },
          {
            src: [
              {
                url: "../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-italic.woff2",
              },
            ],
            style: "italic",
            weight: "400",
          },
          {
            src: [
              {
                url: "../../node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2",
              },
            ],
            style: "normal",
            weight: "600",
          },
        ],
      },
      provider: fontProviders.local(),
    },
  ],
  integrations: [
    apiLinkCheckIntegration(),
    expressiveCode(),
    mdx(),
    react(),
    heads.integration,
    sitemap({
      filter: (page) => heads.listed(page),
      namespaces: {
        image: false,
        news: false,
        video: false,
        xhtml: false,
      },
    }),
    pagefindIntegration(),
    codeStylesheetIntegration(),
    markdownTwinsIntegration(),
    // Must stay last so raw iframe sub-builds skip Pagefind, EC hoisting, and .md twins.
    examplesEmbedIntegration(),
    siteLinkCheckIntegration(),
  ],
  // Markdown processing for pure Astro pages.
  // Astro 7's native Rust Markdown processor. Heading ids are built in;
  // our two ported hast plugins add the skip-first-heading behavior and the
  // hover anchor links (the remark/rehype equivalents on the default branch).
  // skip-first-heading runs first so a dropped title gets no anchor or ToC entry.
  markdown: {
    processor: satteri({
      hastPlugins: [
        satteriMermaidCodeBlocks,
        satteriSkipFirstHeading,
        satteriHeadingAnchors,
        satteriApiLinks,
        satteriTableWrapper,
      ],
    }),
  },
  redirects: {
    "/playground": "/wc/playground/",
    "/wc/configuration/allowfullscreen/":
      "/wc/configuration/attributes-and-styling/",
    "/wc/configuration/dimensions/":
      "/wc/configuration/attributes-and-styling/",
    "/wc/configuration/url/": "/wc/configuration/attributes-and-styling/",
  },
  site: siteUrl,
  trailingSlash: "always",
  vite: {
    define: {
      __GIT_BRANCH__: JSON.stringify(getGitBranch()),
    },
    // Vite plugin type version mismatches across Astro/Tailwind/local plugins.
    plugins: [tailwindPlugin, localCdn, mdxMergeHeadings],
    resolve: {
      alias: {
        "@social-embed/lib": resolve(
          import.meta.dirname,
          "../lib/src/index.ts",
        ),
      },
    },
  },
});
