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

  it("includes both API reference routes with .md twins", () => {
    const records = apiReferenceRecords("https://social-embed.org");
    expect(records.map((r) => r.pathname)).toEqual([
      "/lib/api-reference/",
      "/wc/api-reference/",
    ]);
    expect(records.map((r) => r.markdownUrl)).toEqual([
      "https://social-embed.org/lib/api-reference.md",
      "https://social-embed.org/wc/api-reference.md",
    ]);
    expect(records[0]?.headings.some((h) => h.id === "index")).toBe(true);
    expect(records[1]?.headings.some((h) => h.id === "attributes")).toBe(true);
  });
});
