// @vitest-environment node

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import { mdxToJs } from "satteri";
import { describe, expect, it } from "vitest";
import { apiLinkCheckIntegration } from "./astro-api-link-check";
import { createSatteriApiLinks, satteriApiLinks } from "./satteri-api-links";
import { satteriMermaidCodeBlocks } from "./satteri-mermaid-code-blocks";

describe("satteriApiLinks", () => {
  it("links unambiguous lib, wc, and CSS prop code mentions in Markdown", async () => {
    const processor = await createSatteriMarkdownProcessor({
      hastPlugins: [satteriApiLinks],
    });
    const { code } = await processor.render(
      "Use `convertUrlToEmbedUrl()` with `<o-embed>` and `--social-embed-iframe-width`.\n",
    );
    expect(code).toContain(
      '<a class="api-mention" href="/lib/api-reference/universal/convertUrlToEmbedUrl/"><code>convertUrlToEmbedUrl()</code></a>',
    );
    expect(code).toContain(
      '<a class="api-mention" href="/wc/api-reference/OEmbedElement/"><code>&lt;o-embed&gt;</code></a>',
    );
    expect(code).toContain(
      '<a class="api-mention" href="/wc/api-reference/css-properties/social-embed-iframe-width/"><code>--social-embed-iframe-width</code></a>',
    );
  });

  it("skips headings, existing links, code fences, and generic words", async () => {
    const processor = await createSatteriMarkdownProcessor({
      hastPlugins: [satteriApiLinks],
    });
    const { code } = await processor.render(
      "## `convertUrlToEmbedUrl`\n\n[Keep `convertUrlToEmbedUrl`](/x)\n\nGeneric `url`, `width`, `height`, and `name`.\n\nCall `convertUrlToEmbedUrl(\"https://youtu.be/abc\")`.\n\n```ts\nconvertUrlToEmbedUrl('x')\n```\n",
    );
    expect(code).not.toContain('class="api-mention"');
  });

  it("links parameterized signatures, unambiguous members, instance aliases, and WC types", async () => {
    const processor = await createSatteriMarkdownProcessor({
      hastPlugins: [satteriApiLinks],
    });
    const { code } = await processor.render(
      "Use `convertUrlToEmbedUrl(url)`, `getEmbedUrlFromId(id, ...args)`, `canParseUrl()`, `getIdFromUrl()`, `defaultRegistry.register()`, `provider.getIdFromUrl(url)`, `VimeoProvider.getIdFromUrl()`, and `Dimensions`.\n",
    );
    expect(code).toContain(
      '<a class="api-mention" href="/lib/api-reference/universal/convertUrlToEmbedUrl/"><code>convertUrlToEmbedUrl(url)</code></a>',
    );
    expect(code).toContain(
      '<a class="api-mention" href="/lib/api-reference/registry/EmbedProvider/getEmbedUrlFromId/"><code>getEmbedUrlFromId(id, ...args)</code></a>',
    );
    expect(code).toContain(
      '<a class="api-mention" href="/lib/api-reference/registry/EmbedProvider/canParseUrl/"><code>canParseUrl()</code></a>',
    );
    expect(code).toContain(
      '<a class="api-mention" href="/lib/api-reference/registry/EmbedProvider/getIdFromUrl/"><code>getIdFromUrl()</code></a>',
    );
    expect(code).toContain(
      '<a class="api-mention" href="/lib/api-reference/registry/EmbedProviderRegistry/register/"><code>defaultRegistry.register()</code></a>',
    );
    expect(code).toContain(
      '<a class="api-mention" href="/lib/api-reference/registry/EmbedProvider/getIdFromUrl/"><code>provider.getIdFromUrl(url)</code></a>',
    );
    expect(code).toContain(
      '<a class="api-mention" href="/lib/api-reference/registry/EmbedProvider/getIdFromUrl/"><code>VimeoProvider.getIdFromUrl()</code></a>',
    );
    expect(code).toContain(
      '<a class="api-mention" href="/wc/api-reference/types/Dimensions/"><code>Dimensions</code></a>',
    );
  });

  it("links symbols inside MDX and records dangling api: references", () => {
    const tmp = mkdtempSync(path.join(os.tmpdir(), "api-link-test-"));
    const reportPath = path.join(tmp, "report.ndjson");
    try {
      const out = mdxToJs(
        "Call `getProviderFromUrl()` or `api:doesNotExist`.\n",
        {
          hastPlugins: [createSatteriApiLinks({ reportPath })],
          jsxImportSource: "astro",
        },
      );
      expect(out.code).toContain(
        "/lib/api-reference/universal/getProviderFromUrl/",
      );
      const report = readFileSync(reportPath, "utf8").trim();
      expect(JSON.parse(report)).toMatchObject({ symbol: "doesNotExist" });
    } finally {
      rmSync(tmp, { force: true, recursive: true });
    }
  });

  it("creates missing parent directories when reporting unresolved api: links", () => {
    const tmp = mkdtempSync(path.join(os.tmpdir(), "api-link-nested-"));
    const reportPath = path.join(tmp, "nested", "dir", "report.ndjson");
    try {
      mdxToJs("Call `api:doesNotExist`.\n", {
        hastPlugins: [createSatteriApiLinks({ reportPath })],
        jsxImportSource: "astro",
      });
      const report = readFileSync(reportPath, "utf8").trim();
      expect(JSON.parse(report)).toMatchObject({ symbol: "doesNotExist" });
    } finally {
      rmSync(tmp, { force: true, recursive: true });
    }
  });

  it("links API symbols and packages inside Mermaid code blocks without double-wrapping", async () => {
    const processor = await createSatteriMarkdownProcessor({
      hastPlugins: [satteriMermaidCodeBlocks, satteriApiLinks],
      syntaxHighlight: false,
    });
    const markdown = [
      "```mermaid",
      "flowchart TB",
      '  subgraph lib ["<code>@social-embed/lib</code>"]',
      '    a["1. Detect<br/><code>canParseUrl()</code>"]',
      '    b["2. Render<br/><code>&lt;o-embed&gt;</code>"]',
      "    c[\"<a href='/custom/'><code>getIdFromUrl()</code></a>\"]",
      "  end",
      "```",
    ].join("\n");

    const { code } = await processor.render(markdown);
    expect(code).toContain(
      "&lt;a class='api-mention' href='/lib/'&gt;&lt;code&gt;@social-embed/lib&lt;/code&gt;&lt;/a&gt;",
    );
    expect(code).toContain(
      "&lt;a class='api-mention' href='/lib/api-reference/registry/EmbedProvider/canParseUrl/'&gt;&lt;code&gt;canParseUrl()&lt;/code&gt;&lt;/a&gt;",
    );
    expect(code).toContain(
      "&lt;a class='api-mention' href='/wc/api-reference/OEmbedElement/'&gt;&lt;code&gt;&amp;lt;o-embed&amp;gt;&lt;/code&gt;&lt;/a&gt;",
    );
    expect(code).toContain(
      "&lt;a href='/custom/'&gt;&lt;code&gt;getIdFromUrl()&lt;/code&gt;&lt;/a&gt;",
    );
    expect(code).not.toContain("href='/custom/'&gt;&lt;a class='api-mention'");
  });
});

describe("apiLinkCheckIntegration", () => {
  it("creates missing parent directory before writing report on build setup", async () => {
    const tmp = mkdtempSync(path.join(os.tmpdir(), "api-link-check-"));
    const reportPath = path.join(tmp, ".astro", "api-link-report.ndjson");
    const dataStorePath = path.join(tmp, ".astro", "data-store.json");
    const prevEnv = process.env.SOCIAL_EMBED_API_LINK_REPORT;
    try {
      const integration = apiLinkCheckIntegration({
        dataStorePath,
        reportPath,
      });
      const setupHook = integration.hooks["astro:config:setup"];
      type SetupArg = Parameters<NonNullable<typeof setupHook>>[0];
      await setupHook?.({ command: "build" } as SetupArg);
      expect(readFileSync(reportPath, "utf8")).toBe("");
      expect(process.env.SOCIAL_EMBED_API_LINK_REPORT).toBe(reportPath);
    } finally {
      if (prevEnv === undefined) {
        delete process.env.SOCIAL_EMBED_API_LINK_REPORT;
      } else {
        process.env.SOCIAL_EMBED_API_LINK_REPORT = prevEnv;
      }
      rmSync(tmp, { force: true, recursive: true });
    }
  });
});
