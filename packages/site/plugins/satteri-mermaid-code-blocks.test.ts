// @vitest-environment node

import { createSatteriMarkdownProcessor } from "@astrojs/markdown-satteri";
import { beforeAll, describe, expect, it } from "vitest";
import { satteriMermaidCodeBlocks } from "./satteri-mermaid-code-blocks";

let processor: Awaited<ReturnType<typeof createSatteriMarkdownProcessor>>;

beforeAll(async () => {
  // Match astro-expressive-code disabling built-in Shiki so code blocks reach hastPlugins raw.
  processor = await createSatteriMarkdownProcessor({
    hastPlugins: [satteriMermaidCodeBlocks],
    syntaxHighlight: false,
  });
});

describe("satteriMermaidCodeBlocks", () => {
  it('converts mermaid fences into <pre class="mermaid"> without touching other languages', async () => {
    const markdown = [
      "```mermaid",
      "flowchart LR",
      '  url["URL"] --> render["Render <o-embed>"]',
      "```",
      "",
      "```ts",
      "const unchanged = true;",
      "```",
    ].join("\n");

    const { code } = await processor.render(markdown);

    expect(code).toContain('<figure class="mermaid-figure">');
    expect(code).toContain('<pre class="mermaid">flowchart LR');
    expect(code).toContain('class="mermaid-toolbar"');
    expect(code).toContain('class="mermaid-open-btn"');
    expect(code).toContain("&lt;o-embed&gt;");
    expect(code).not.toContain('class="language-mermaid"');
    expect(code).toContain("unchanged");
  });
});
