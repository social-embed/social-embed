// @vitest-environment node

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import { mdxToJs } from "satteri";
import { describe, expect, it } from "vitest";
import { createSatteriApiLinks, satteriApiLinks } from "./satteri-api-links";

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
      "## `convertUrlToEmbedUrl`\n\n[Keep `convertUrlToEmbedUrl`](/x)\n\nGeneric `url` and `width`.\n\n```ts\nconvertUrlToEmbedUrl('x')\n```\n",
    );
    expect(code).not.toContain('class="api-mention"');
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
});
