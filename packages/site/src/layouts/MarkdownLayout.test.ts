// @vitest-environment node

import { loadRenderers } from "astro:container";
import { getContainerRenderer } from "@astrojs/react/container-renderer";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";

import MarkdownLayout from "./MarkdownLayout.astro";

// Load React renderer for components that use client:load (e.g., SearchModal)
const renderers = await loadRenderers([getContainerRenderer()]);

// Container options with site URL for BaseLayout's canonical link
const CONTAINER_OPTIONS = {
  astroConfig: {
    site: "https://example.com",
  },
  renderers,
};

// Render options with URL context
const RENDER_OPTIONS_BASE = {
  request: new Request("https://example.com/test-page"),
};

describe("MarkdownLayout", () => {
  describe("skipMarkdownTitle", () => {
    it("adds skip-markdown-title class when skipMarkdownTitle is true", async () => {
      const container = await AstroContainer.create(CONTAINER_OPTIONS);
      const result = await container.renderToString(MarkdownLayout, {
        ...RENDER_OPTIONS_BASE,
        props: {
          frontmatter: {
            skipMarkdownTitle: true,
            title: "Test Title",
          },
        },
        slots: {
          default: "<h1>README Title</h1><p>Content</p>",
        },
      });

      // Should have the wrapper class that hides the h1
      expect(result).toContain('class="skip-markdown-title"');
      // Should still have the layout's h1 (Astro adds data-astro-cid-* attributes)
      expect(result).toMatch(/<h1[^>]*>Test Title<\/h1>/);
      // Should have the slotted h1 (CSS hides it, not removed)
      expect(result).toContain("<h1>README Title</h1>");
    });

    it("does NOT add skip-markdown-title class when skipMarkdownTitle is false", async () => {
      const container = await AstroContainer.create(CONTAINER_OPTIONS);
      const result = await container.renderToString(MarkdownLayout, {
        ...RENDER_OPTIONS_BASE,
        props: {
          frontmatter: {
            skipMarkdownTitle: false,
            title: "Test Title",
          },
        },
        slots: {
          default: "<h1>README Title</h1><p>Content</p>",
        },
      });

      // Should NOT have the wrapper class
      expect(result).not.toContain("skip-markdown-title");
    });

    it("does NOT add skip-markdown-title class when skipMarkdownTitle is undefined", async () => {
      const container = await AstroContainer.create(CONTAINER_OPTIONS);
      const result = await container.renderToString(MarkdownLayout, {
        ...RENDER_OPTIONS_BASE,
        props: {
          frontmatter: {
            title: "Test Title",
          },
        },
        slots: {
          default: "<h1>README Title</h1><p>Content</p>",
        },
      });

      // Should NOT have the wrapper class
      expect(result).not.toContain("skip-markdown-title");
    });
  });

  describe("docs subbar and header purity", () => {
    it("keeps sidebar and ToC toggles out of <header> and orders .docs-subbar before <main>", async () => {
      const container = await AstroContainer.create(CONTAINER_OPTIONS);
      const result = await container.renderToString(MarkdownLayout, {
        ...RENDER_OPTIONS_BASE,
        props: {
          frontmatter: {
            title: "Guide",
          },
          headings: [{ depth: 2, slug: "overview", text: "Overview" }],
        },
        slots: {
          default: "<h2 id='overview'>Overview</h2><p>Body</p>",
        },
      });

      const headerMatch = result.match(/<header[\s\S]*?<\/header>/);
      expect(headerMatch).not.toBeNull();
      expect(headerMatch?.[0]).not.toContain("mobile-sidebar-toggle");
      expect(headerMatch?.[0]).not.toContain("mobile-toc-toggle");

      const subbarIndex = result.indexOf('class="docs-subbar"');
      const mainIndex = result.indexOf('id="main-content"');
      expect(subbarIndex).toBeGreaterThan(-1);
      expect(mainIndex).toBeGreaterThan(subbarIndex);
      expect(result).toContain('id="mobile-toc-toggle"');
    });

    it("omits #mobile-toc-toggle when headings are empty or tableOfContents is false", async () => {
      const container = await AstroContainer.create(CONTAINER_OPTIONS);
      const noHeadings = await container.renderToString(MarkdownLayout, {
        ...RENDER_OPTIONS_BASE,
        props: {
          frontmatter: { title: "Playground" },
          headings: [],
        },
        slots: { default: "<p>App</p>" },
      });
      expect(noHeadings).toContain('id="mobile-sidebar-toggle"');
      expect(noHeadings).not.toContain('id="mobile-toc-toggle"');

      const disabledToc = await container.renderToString(MarkdownLayout, {
        ...RENDER_OPTIONS_BASE,
        props: {
          frontmatter: { tableOfContents: false, title: "No ToC" },
          headings: [{ depth: 2, slug: "sec", text: "Section" }],
        },
        slots: { default: "<h2 id='sec'>Section</h2>" },
      });
      expect(disabledToc).not.toContain('id="mobile-toc-toggle"');
    });
  });

  describe("mobile sidebar", () => {
    it("renders the default docs sidebar when no mobile-sidebar slot is passed", async () => {
      const container = await AstroContainer.create(CONTAINER_OPTIONS);
      const result = await container.renderToString(MarkdownLayout, {
        props: {
          frontmatter: { title: "@social-embed/lib" },
        },
        request: new Request("https://example.com/lib/"),
        slots: { default: "<p>Lib docs</p>" },
      });

      const mobileSidebarMatch = result.match(
        /class="mobile-sidebar-content"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/,
      );
      expect(mobileSidebarMatch).not.toBeNull();
      const content = mobileSidebarMatch?.[1] ?? "";
      expect(content).toContain('class="sidebar-nav"');
      expect(content).toContain('aria-label="Documentation"');
      expect(content).toContain("@social-embed/lib");
    });

    it("renders custom mobile-sidebar slot instead of default docs sidebar when passed", async () => {
      const container = await AstroContainer.create(CONTAINER_OPTIONS);
      const result = await container.renderToString(MarkdownLayout, {
        props: {
          frontmatter: { title: "API Reference" },
        },
        request: new Request("https://example.com/lib/api-reference/"),
        slots: {
          default: "<p>API docs</p>",
          "mobile-sidebar":
            '<nav class="api-nav" aria-label="Custom API">API</nav>',
        },
      });

      const mobileSidebarMatch = result.match(
        /class="mobile-sidebar-content"[^>]*>([\s\S]*?)<\/div>\s*<\/div>\s*<\/div>/,
      );
      expect(mobileSidebarMatch).not.toBeNull();
      const content = mobileSidebarMatch?.[1] ?? "";
      expect(content).toContain('class="api-nav"');
      expect(content).not.toContain('class="sidebar-nav"');
    });
  });

  describe("package nav API reference links", () => {
    it("links both wc and lib API references and marks nested WC API routes active", async () => {
      const container = await AstroContainer.create(CONTAINER_OPTIONS);
      const result = await container.renderToString(MarkdownLayout, {
        props: {
          frontmatter: { title: "OEmbedElement" },
        },
        request: new Request(
          "https://example.com/wc/api-reference/OEmbedElement/",
        ),
        slots: { default: "<p>API docs</p>" },
      });

      const navMatch = result.match(
        /<nav[^>]*aria-label="Packages"[^>]*>([\s\S]*?)<\/nav>/,
      );
      expect(navMatch).not.toBeNull();
      const navHtml = navMatch?.[1] ?? "";
      expect(navHtml).toContain('href="/lib/api-reference/"');
      expect(navHtml).toMatch(
        /<a[^>]*href="\/wc\/api-reference\/"[^>]*aria-current="page"|<a[^>]*aria-current="page"[^>]*href="\/wc\/api-reference\/"/,
      );
    });
  });

  describe("identifier heading breaks", () => {
    it("inserts <wbr> at dot and camelCase boundaries without stray spaces", async () => {
      const container = await AstroContainer.create(CONTAINER_OPTIONS);
      const result = await container.renderToString(MarkdownLayout, {
        ...RENDER_OPTIONS_BASE,
        props: {
          frontmatter: {
            title: "OEmbedElement.calculateDefaultDimensions",
          },
        },
        slots: { default: "<p>Content</p>" },
      });

      expect(result).toMatch(
        /<h1[^>]*>OEmbed<wbr[^>]*>Element\.<wbr[^>]*>calculate<wbr[^>]*>Default<wbr[^>]*>Dimensions<\/h1>/,
      );
    });

    it("leaves multi-word titles without <wbr> tags", async () => {
      const container = await AstroContainer.create(CONTAINER_OPTIONS);
      const result = await container.renderToString(MarkdownLayout, {
        ...RENDER_OPTIONS_BASE,
        props: {
          frontmatter: {
            title: "Getting Started",
          },
        },
        slots: { default: "<p>Content</p>" },
      });

      expect(result).toMatch(/<h1[^>]*>Getting Started<\/h1>/);
    });
  });
});
