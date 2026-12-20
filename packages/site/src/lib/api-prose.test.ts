// @vitest-environment node

import { describe, expect, it } from "vitest";
import { API_SYMBOL_LINKS } from "./api-catalog";
import {
  extractOEmbedPreview,
  firstParagraphMarkdown,
  firstSentencePlain,
  parseApiProse,
  tokenizeApiInline,
} from "./api-prose";
import { tokenizeType } from "./api-type-tokens";

describe("api-prose", () => {
  it("parses Wistia bullet lists with continuation Markdown links", () => {
    const raw = [
      "Regex pattern to match Wistia media IDs from URL formats such as:",
      "",
      "- `https://support.wistia.com/medias/26sk4lmiix`",
      "- `https://support.wi.st/medias/26sk4lmiix`, the short domain",
      "  [Wistia's embed docs](https://wistia.com/support/developers/construct-an-embed-code)",
      "  mention",
    ].join("\n");

    const blocks = parseApiProse(raw);
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toEqual({
      kind: "p",
      text: "Regex pattern to match Wistia media IDs from URL formats such as:",
    });
    expect(blocks[1]?.kind).toBe("ul");
    if (blocks[1]?.kind === "ul") {
      expect(blocks[1].items).toHaveLength(2);
      const lastInline = tokenizeApiInline(
        blocks[1].items[1].text,
        API_SYMBOL_LINKS,
      );
      expect(lastInline).toContainEqual({
        code: false,
        external: true,
        href: "https://wistia.com/support/developers/construct-an-embed-code",
        kind: "link",
        text: "Wistia's embed docs",
      });
    }
  });

  it("resolves {@link EmbedProvider} to its canonical page", () => {
    const spans = tokenizeApiInline(
      "A provider implementation for Wistia, following the {@link EmbedProvider} interface.",
      API_SYMBOL_LINKS,
    );
    expect(spans).toContainEqual({
      code: true,
      external: undefined,
      href: "/lib/api-reference/registry/EmbedProvider/",
      kind: "link",
      mention: true,
      text: "EmbedProvider",
      title: "EmbedProvider (interface)",
    });
  });

  it("keeps HTML tags inside inline code escaped as code spans", () => {
    const spans = tokenizeApiInline(
      "Renders a Vimeo `<iframe>` from a recognized Vimeo URL.",
      API_SYMBOL_LINKS,
    );
    expect(spans).toContainEqual({ kind: "code", text: "<iframe>" });
  });

  it("produces clean single-line plain summaries", () => {
    expect(
      firstSentencePlain(
        "Follows {@link EmbedProvider} and [MDN](https://developer.mozilla.org) with `<iframe>`.",
      ),
    ).toBe("Follows EmbedProvider and MDN with <iframe>.");
  });

  it("links JS, TS, DOM, and Lit built-ins when builtins option is enabled", () => {
    const regexpTokens = tokenizeType("RegExp", API_SYMBOL_LINKS, {
      builtins: true,
    });
    expect(regexpTokens[0]).toMatchObject({
      external: true,
      href: "https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp",
      kind: "link",
      text: "RegExp",
      title: "RegExp (MDN)",
    });

    const recordTokens = tokenizeType(
      "Record<string, TemplateResult>",
      API_SYMBOL_LINKS,
      { builtins: true },
    );
    expect(recordTokens.find((t) => t.text === "Record")?.href).toContain(
      "typescriptlang.org/docs/handbook/utility-types.html#recordkeys-type",
    );
    expect(
      recordTokens.find((t) => t.text === "TemplateResult")?.href,
    ).toContain("lit.dev/docs/api/templates/#TemplateResult");
    expect(recordTokens.find((t) => t.text === "string")?.href).toContain(
      "developer.mozilla.org",
    );
  });

  it("preserves inline markdown in firstParagraphMarkdown and drops trailing colons", () => {
    const raw =
      "Renders a `<iframe>` via {@link EmbedProvider} for formats such as:\n\n- `a`\n- `b`";
    expect(firstParagraphMarkdown(raw)).toBe(
      "Renders a `<iframe>` via {@link EmbedProvider} for formats such as",
    );
  });

  it("keeps inline code and {@link} unlinked when linkSymbols is false", () => {
    const spans = tokenizeApiInline(
      "See `EmbedProvider` and {@link EmbedProvider}.",
      API_SYMBOL_LINKS,
      { linkSymbols: false },
    );
    expect(spans).toContainEqual({ kind: "code", text: "EmbedProvider" });
    expect(spans.some((s) => s.kind === "link")).toBe(false);
  });

  it("suppresses self-links when currentHref matches the resolved target", () => {
    const selfHref = "/lib/api-reference/registry/EmbedProvider/";
    const spans = tokenizeApiInline(
      "Returns {@link EmbedProvider} or `EmbedProvider`.",
      API_SYMBOL_LINKS,
      { currentHref: selfHref },
    );
    expect(spans.some((s) => s.kind === "link")).toBe(false);
    expect(
      spans.filter((s) => s.kind === "code" && s.text === "EmbedProvider"),
    ).toHaveLength(2);
  });

  it("parses safe <o-embed> previews with presets and rejects unsafe snippets", () => {
    expect(
      extractOEmbedPreview(
        '<o-embed url="https://www.youtube.com/watch?v=Bd8_vO5zrjo" data-ignored="1"></o-embed>',
      ),
    ).toEqual({
      attrs: { url: "https://www.youtube.com/watch?v=Bd8_vO5zrjo" },
      preset: "default",
    });
    expect(
      extractOEmbedPreview(
        '<o-embed url="https://www.youtube.com/shorts/abc123"></o-embed>',
      )?.preset,
    ).toBe("shorts");
    expect(
      extractOEmbedPreview(
        '<o-embed url="https://open.spotify.com/track/abc123"></o-embed>',
      )?.preset,
    ).toBe("spotify");
    expect(
      extractOEmbedPreview(
        '<o-embed url="https://vimeo.com/123456789"></o-embed>',
      )?.preset,
    ).toBe("vimeo");
    expect(
      extractOEmbedPreview(
        '<o-embed url="https://support.wistia.com/medias/26sk4lmiix"></o-embed>',
      )?.preset,
    ).toBe("square-ish");

    expect(
      extractOEmbedPreview(
        '<!-- no-preview --><o-embed url="https://vimeo.com/123"></o-embed>',
      ),
    ).toBeUndefined();
    expect(
      extractOEmbedPreview(
        '<o-embed url="https://vimeo.com/123"></o-embed><script>alert(1)</script>',
      ),
    ).toBeUndefined();
    expect(
      extractOEmbedPreview(
        '<o-embed url="https://vimeo.com/123" onclick="alert(1)"></o-embed>',
      ),
    ).toBeUndefined();
    expect(
      extractOEmbedPreview('<o-embed url="javascript:alert(1)"></o-embed>'),
    ).toBeUndefined();
    expect(
      extractOEmbedPreview('<o-embed url="https://vimeo.com/123" />'),
    ).toBeUndefined();
  });

  it("interlinks unambiguous member method mentions and argument call expressions", () => {
    const memberSpans = tokenizeApiInline(
      "calls the provider's `getIdFromUrl()` and `getEmbedUrlFromId()`.",
      API_SYMBOL_LINKS,
    );
    expect(memberSpans).toContainEqual({
      code: true,
      external: undefined,
      href: "/lib/api-reference/registry/EmbedProvider/getIdFromUrl/",
      kind: "link",
      mention: true,
      text: "getIdFromUrl()",
      title: "EmbedProvider.getIdFromUrl (method)",
    });
    expect(memberSpans).toContainEqual({
      code: true,
      external: undefined,
      href: "/lib/api-reference/registry/EmbedProvider/getEmbedUrlFromId/",
      kind: "link",
      mention: true,
      text: "getEmbedUrlFromId()",
      title: "EmbedProvider.getEmbedUrlFromId (method)",
    });

    const callSpans = tokenizeApiInline(
      "via `getProviderFromUrl(this.url)`",
      API_SYMBOL_LINKS,
    );
    expect(callSpans).toContainEqual({
      code: true,
      external: undefined,
      href: "/lib/api-reference/universal/getProviderFromUrl/",
      kind: "link",
      mention: true,
      text: "getProviderFromUrl(this.url)",
      title: "getProviderFromUrl (function)",
    });
  });
});
