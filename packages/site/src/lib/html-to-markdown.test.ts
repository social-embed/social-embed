// @vitest-environment node

import { describe, expect, it } from "vitest";
import { extractContentMarkdown, markdownDocument } from "./html-to-markdown";

describe("html-to-markdown", () => {
  it("reconstructs Expressive Code newlines and drops copy/sr-only chrome", () => {
    const html = `<article>
      <h2>Install <a class="anchor-link" href="#install"><span class="anchor-icon"></span></a></h2>
      <div class="expressive-code">
        <script>/* copy helper */</script>
        <figure class="frame">
          <figcaption class="header"><span class="sr-only">Terminal window</span></figcaption>
          <pre data-language="ts"><code>
            <div class="ec-line"><div class="code"><span>const a = 1;</span></div></div>
            <div class="ec-line"><div class="code"><span>const b = 2;</span></div></div>
          </code></pre>
          <div class="copy"><button data-code="x">Copy</button></div>
        </figure>
      </div>
    </article>`;
    const md = extractContentMarkdown(html);
    expect(md).toContain("```ts\nconst a = 1;\nconst b = 2;\n```");
    expect(md).not.toContain("Terminal window");
    expect(md).not.toContain("Copy");
  });

  it("converts Mermaid figures, Tabs panels with labels, and Aside callouts", () => {
    const html = `<article>
      <figure class="mermaid-figure">
        <pre class="mermaid">flowchart LR\n  A --&gt; B</pre>
        <div class="mermaid-toolbar" data-pagefind-ignore="all"><button>Full view</button></div>
      </figure>
      <div data-tab-panel data-tab-label="npm"><p>npm install foo</p></div>
      <div data-tab-panel data-tab-label="pnpm"><p>pnpm add foo</p></div>
      <aside class="aside"><p class="aside-title"><span>Tip</span></p><div class="aside-content"><p>Keep the URL.</p></div></aside>
      <o-embed url="https://youtu.be/Bd8_vO5zrjo"></o-embed>
    </article>`;
    const md = extractContentMarkdown(html);
    expect(md).toContain("```mermaid\nflowchart LR\n  A --> B\n```");
    expect(md).not.toContain("Full view");
    expect(md).toContain("**npm**");
    expect(md).toContain("npm install foo");
    expect(md).toContain("**pnpm**");
    expect(md).toContain("pnpm add foo");
    expect(md).toContain("> **Tip**");
    expect(md).toContain("> Keep the URL.");
    expect(md).not.toContain("<o-embed");
  });

  it("unwraps Mermaid api-mention anchor tags in Markdown twins", () => {
    const html = `<article>
      <figure class="mermaid-figure">
        <pre class="mermaid">flowchart TB\n  a[&quot;&lt;a class='api-mention' href='/lib/api-reference/registry/EmbedProvider/canParseUrl/'&gt;&lt;code&gt;canParseUrl()&lt;/code&gt;&lt;/a&gt;&quot;]</pre>
      </figure>
    </article>`;
    const md = extractContentMarkdown(html);
    expect(md).toContain('a["<code>canParseUrl()</code>"]');
    expect(md).not.toContain("api-mention");
  });

  it("strips HTML comments outside code blocks while preserving comments in code", () => {
    const html = `<article>
      <!-- Hero -->
      <p>Hello world.</p>
      <!-- Code example -->
      <div class="expressive-code">
        <figure class="frame">
          <pre data-language="html"><code>
            <div class="ec-line"><div class="code"><span>&lt;!-- kept in code --&gt;</span></div></div>
          </code></pre>
        </figure>
      </div>
    </article>`;
    const md = extractContentMarkdown(html);
    expect(md).not.toContain("<!-- Hero -->");
    expect(md).not.toContain("<!-- Code example -->");
    expect(md).toContain("<!-- kept in code -->");
  });

  it("formats markdownDocument with title, source URL, and description", () => {
    const doc = markdownDocument({
      body: "Body text.",
      description: "Summary line.",
      title: "Getting started",
      url: "https://social-embed.org/getting-started/",
    });
    expect(doc).toBe(
      "# Getting started\n\nSource: https://social-embed.org/getting-started/\n\n> Summary line.\n\nBody text.\n",
    );
  });
});
