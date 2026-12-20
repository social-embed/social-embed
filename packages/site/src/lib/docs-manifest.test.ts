// @vitest-environment node

import { describe, expect, it } from "vitest";
import {
  apiReferenceRecords,
  buildDocsManifest,
  buildLlmsTxt,
} from "./docs-manifest";
import { isIndexSource, markdownPath, pathnameFromEntryId } from "./docs-paths";

describe("docs-paths", () => {
  it("handles numeric-prefixed index files and leaf pages", () => {
    expect(isIndexSource("src/content/docs/lib/00-index.mdx")).toBe(true);
    expect(isIndexSource("src/content/docs/wc/00-index.mdx")).toBe(true);
    expect(isIndexSource("src/content/docs/lib/installation.mdx")).toBe(false);
    expect(pathnameFromEntryId("lib/00-index.mdx")).toBe("/lib/");
    expect(pathnameFromEntryId("00-getting-started.mdx")).toBe(
      "/getting-started/",
    );
    expect(markdownPath("/", true)).toBe("/index.md");
    expect(markdownPath("/lib/", true)).toBe("/lib/index.md");
    expect(markdownPath("/getting-started/", false)).toBe(
      "/getting-started.md",
    );
  });
});

describe("docs-manifest", () => {
  const samplePages = [
    {
      description: "Root summary",
      headings: [],
      isIndex: true,
      markdownUrl: "https://social-embed.org/index.md",
      pathname: "/",
      section: "Overview",
      title: "social-embed",
      url: "https://social-embed.org/",
    },
    {
      description: "Install guide",
      headings: [{ id: "cdn", level: 2, text: "CDN" }],
      isIndex: false,
      markdownUrl: "https://social-embed.org/getting-started.md",
      pathname: "/getting-started/",
      section: "Getting Started",
      title: "Getting started",
      url: "https://social-embed.org/getting-started/",
    },
  ];

  it("builds docs.json with agentEntrypoints and absolute URLs", () => {
    const manifest = buildDocsManifest("https://social-embed.org", samplePages);
    expect(manifest.agentEntrypoints).toEqual({
      llms: "/llms.txt",
      llmsFull: "/llms-full.txt",
      manifest: "/docs.json",
    });
    expect(manifest.pages).toHaveLength(2);
    expect(manifest.pages[1]?.markdownUrl).toBe(
      "https://social-embed.org/getting-started.md",
    );
  });

  it("builds llms.txt with absolute links and optional section", () => {
    const txt = buildLlmsTxt("https://social-embed.org", samplePages);
    expect(txt).toContain("# social-embed");
    expect(txt).toContain(
      "- [Getting started](https://social-embed.org/getting-started/): Install guide",
    );
    expect(txt).toContain("https://social-embed.org/llms-full.txt");
    expect(txt).toContain("https://social-embed.org/docs.json");
  });

  it("includes both API reference overviews and per-symbol pages with .md twins", () => {
    const records = apiReferenceRecords("https://social-embed.org");
    const libIndex = records.find((r) => r.pathname === "/lib/api-reference/");
    const wcIndex = records.find((r) => r.pathname === "/wc/api-reference/");
    expect(libIndex?.markdownUrl).toBe(
      "https://social-embed.org/lib/api-reference/index.md",
    );
    expect(wcIndex?.markdownUrl).toBe(
      "https://social-embed.org/wc/api-reference/index.md",
    );
    expect(
      records.some(
        (r) =>
          r.pathname ===
            "/lib/api-reference/providers/wistia/WistiaProvider/" &&
          r.markdownUrl ===
            "https://social-embed.org/lib/api-reference/providers/wistia/WistiaProvider.md",
      ),
    ).toBe(true);
    expect(
      records.some(
        (r) =>
          r.pathname === "/wc/api-reference/providers/vimeo/renderVimeo/" &&
          r.markdownUrl ===
            "https://social-embed.org/wc/api-reference/providers/vimeo/renderVimeo.md",
      ),
    ).toBe(true);
  });
});
