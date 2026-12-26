// @vitest-environment node

import { describe, expect, it } from "vitest";
import {
  ALL_API_PAGES,
  API_SYMBOL_LINKS,
  LIB_API_BUCKETS,
  LIB_API_PAGES,
  WC_API_BUCKETS,
  WC_API_PAGES,
  relatedLinksFor,
} from "./api-catalog";

describe("api-catalog", () => {
  it("separates lib exports by provider and orders primary objects and kinds first", () => {
    const wistia = LIB_API_BUCKETS.find((b) => b.provider === "wistia");
    expect(wistia?.pages.map((p) => p.name)).toEqual([
      "WistiaProvider",
      "getWistiaEmbedUrlFromId",
      "getWistiaIdFromUrl",
      "wistiaUrlRegex",
    ]);

    const registry = LIB_API_BUCKETS.find((b) => b.id === "registry");
    expect(registry?.pages.map((p) => p.name).slice(0, 3)).toEqual([
      "EmbedProviderRegistry",
      "EmbedProvider",
      "ProviderDimensions",
    ]);
  });

  it("separates wc members by provider and orders methods before static defaults", () => {
    const vimeo = WC_API_BUCKETS.find((b) => b.provider === "vimeo");
    expect(vimeo?.pages.map((p) => p.name)).toEqual([
      "renderVimeo",
      "vimeoDefaultDimensions",
    ]);

    const element = WC_API_BUCKETS.find((b) => b.id === "element");
    expect(element?.pages[0]?.name).toBe("OEmbedElement");

    const types = WC_API_BUCKETS.find((b) => b.id === "types");
    expect(types?.pages.map((p) => p.name)).toContain("Dimensions");
    const dimensions = types?.pages.find((p) => p.name === "Dimensions");
    expect(dimensions?.members?.map((m) => m.name).sort()).toEqual([
      "height",
      "heightWithUnits",
      "width",
      "widthWithUnits",
    ]);
  });

  it("gives every page a unique canonical href and links owner members", () => {
    const hrefs = ALL_API_PAGES.map((p) => p.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    expect(API_SYMBOL_LINKS.get("EmbedProvider")?.href).toBe(
      "/lib/api-reference/registry/EmbedProvider/",
    );
    expect(API_SYMBOL_LINKS.get("OEmbedElement.renderVimeo")?.href).toBe(
      "/wc/api-reference/providers/vimeo/renderVimeo/",
    );
    expect(API_SYMBOL_LINKS.get("--social-embed-iframe-width")?.href).toBe(
      "/wc/api-reference/css-properties/social-embed-iframe-width/",
    );
    expect(API_SYMBOL_LINKS.get("Dimensions")?.href).toBe(
      "/wc/api-reference/types/Dimensions/",
    );
    expect(API_SYMBOL_LINKS.get("Dimensions.width")?.href).toBe(
      "/wc/api-reference/types/Dimensions/width/",
    );
    expect(API_SYMBOL_LINKS.get("widthWithUnits")?.href).toBe(
      "/wc/api-reference/types/Dimensions/widthWithUnits/",
    );
  });

  it("computes bidirectional related links for WC providers, lib providers, and renderIframe", () => {
    const renderWistia = WC_API_PAGES.find((p) => p.name === "renderWistia");
    expect(renderWistia).toBeDefined();
    if (!renderWistia) return;
    const wcRelated = relatedLinksFor(renderWistia);
    expect(wcRelated.find((g) => g.label === "Guide")?.links).toContainEqual({
      href: "/wc/providers/wistia/",
      label: "Wistia provider guide",
    });
    expect(
      wcRelated.find((g) => g.label === "@social-embed/lib")?.links.length,
    ).toBeGreaterThan(0);

    const wistiaProvider = LIB_API_PAGES.find(
      (p) => p.name === "WistiaProvider",
    );
    expect(wistiaProvider).toBeDefined();
    if (!wistiaProvider) return;
    const libRelated = relatedLinksFor(wistiaProvider);
    expect(libRelated.map((g) => g.label)).toEqual([
      "Guide",
      "Web Component",
      "Same provider",
    ]);

    const renderIframe = WC_API_PAGES.find((p) => p.name === "renderIframe");
    expect(renderIframe).toBeDefined();
    if (!renderIframe) return;
    const iframeRelated = relatedLinksFor(renderIframe);
    expect(
      iframeRelated.find((g) => g.label === "Guide")?.links,
    ).toContainEqual({
      href: "/wc/providers/generic/",
      label: "Generic fallback guide",
    });
    expect(
      iframeRelated
        .find((g) => g.label === "@social-embed/lib")
        ?.links.map((l) => l.label),
    ).toEqual(["isValidUrl", "getProviderFromUrl", "convertUrlToEmbedUrl"]);
  });

  it("carries valueType/defaultValue on staticDefaults and normalized ApiExample objects", () => {
    const vimeoDefaults = WC_API_PAGES.find(
      (p) => p.name === "vimeoDefaultDimensions",
    );
    expect(vimeoDefaults?.valueType).toBeTruthy();
    expect(vimeoDefaults?.defaultValue).toBeTruthy();

    const renderWistia = WC_API_PAGES.find((p) => p.name === "renderWistia");
    expect(renderWistia?.examples.length).toBeGreaterThan(0);
    expect(renderWistia?.examples[0]).toMatchObject({
      code: expect.stringContaining("<o-embed"),
      lang: "html",
    });

    const wistiaProvider = LIB_API_PAGES.find(
      (p) => p.name === "WistiaProvider",
    );
    expect(wistiaProvider?.examples.length).toBeGreaterThan(0);
    expect(wistiaProvider?.examples[0]).toMatchObject({
      code: expect.stringContaining("WistiaProvider"),
      lang: "ts",
    });
  });

  it("exposes unambiguous member aliases without capturing generic attribute names", () => {
    expect(API_SYMBOL_LINKS.get("getIdFromUrl")?.href).toBe(
      "/lib/api-reference/registry/EmbedProvider/getIdFromUrl/",
    );
    expect(API_SYMBOL_LINKS.get("getIdFromUrl()")?.href).toBe(
      "/lib/api-reference/registry/EmbedProvider/getIdFromUrl/",
    );
    expect(API_SYMBOL_LINKS.get("getEmbedUrlFromId")?.href).toBe(
      "/lib/api-reference/registry/EmbedProvider/getEmbedUrlFromId/",
    );
    expect(API_SYMBOL_LINKS.get("getEmbedUrlFromId()")?.href).toBe(
      "/lib/api-reference/registry/EmbedProvider/getEmbedUrlFromId/",
    );
    expect(API_SYMBOL_LINKS.get("canParseUrl()")?.href).toBe(
      "/lib/api-reference/registry/EmbedProvider/canParseUrl/",
    );
    expect(API_SYMBOL_LINKS.get("render()")?.href).toBe(
      "/wc/api-reference/methods/render/",
    );

    for (const generic of ["name", "url", "width", "height"]) {
      expect(API_SYMBOL_LINKS.has(generic)).toBe(false);
    }
  });
});
