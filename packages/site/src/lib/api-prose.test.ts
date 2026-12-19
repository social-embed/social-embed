// @vitest-environment node

import { describe, expect, it } from "vitest";
import { API_SYMBOL_LINKS } from "./api-catalog";
import {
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
});
