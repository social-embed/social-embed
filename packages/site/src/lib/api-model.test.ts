// @vitest-environment node

import { describe, expect, it } from "vitest";
import apiModel from "../data/api-model.json";
import { tokenizeType } from "./api-type-tokens";

describe("api-model.json", () => {
  it("contains all 45 @social-embed/lib exports with non-empty TSDoc summaries", () => {
    expect(apiModel.lib.exports).toHaveLength(45);
    const names = apiModel.lib.exports.map((e) => e.name);
    expect(names).toContain("convertUrlToEmbedUrl");
    expect(names).toContain("resolveProviderEmbedUrl");
    expect(names).toContain("getProviderFromUrl");
    expect(names).toContain("EmbedProvider");
    expect(names).toContain("ProviderDimensions");
    expect(names).toContain("EmbedProviderRegistry");
    expect(names).toContain("isValidUrl");
    expect(names).toContain("defaultProviders");
    expect(names).toContain("SpotifyType");
    expect(names).toContain("getDailyMotionEmbedUrlFromId");
    expect(apiModel.lib.exports.filter((e) => !e.summary)).toEqual([]);

    const convert = apiModel.lib.exports.find(
      (e) => e.name === "convertUrlToEmbedUrl",
    );
    const getProv = apiModel.lib.exports.find(
      (e) => e.name === "getProviderFromUrl",
    );
    expect(convert?.returnType).toBe("string");
    expect(getProv?.returnType).toBe("EmbedProvider | undefined");
  });

  it("tokenizes and links exported types inside TypeScript annotations", () => {
    const links = new Map([["EmbedProvider", "#EmbedProvider"]]);
    const tokens = tokenizeType("EmbedProvider | undefined", links);
    expect(tokens).toEqual([
      { href: "#EmbedProvider", kind: "link", text: "EmbedProvider" },
      { kind: "punct", text: " " },
      { kind: "punct", text: "|" },
      { kind: "punct", text: " " },
      { kind: "keyword", text: "undefined" },
    ]);
  });

  it("contains OEmbedElement attributes, default slot, and CSS custom properties", () => {
    expect(apiModel.wc.tagName).toBe("o-embed");
    expect(apiModel.wc.attributes.map((a) => a.name).sort()).toEqual([
      "activation",
      "allowfullscreen",
      "frameborder",
      "height",
      "title",
      "url",
      "width",
    ]);
    expect(apiModel.wc.slots.map((s) => s.name)).toContain("default");
    expect(apiModel.wc.cssProps.map((c) => c.name).sort()).toEqual([
      "--social-embed-guard-outline",
      "--social-embed-guard-outline-offset",
      "--social-embed-iframe-height",
      "--social-embed-iframe-width",
    ]);
    expect(apiModel.wc.properties.map((p) => p.name)).toContain(
      "isInteractive",
    );
    expect(apiModel.wc.methods.map((m) => m.name)).toContain("activate");
    expect(apiModel.wc.methods.map((m) => m.name)).toContain("lock");
    const guardEvent = apiModel.wc.types.find(
      (t) => t.name === "OEmbedGuardEventDetail",
    );
    expect(guardEvent?.kind).toBe("interface");
    expect(guardEvent?.members.map((m) => m.name).sort()).toEqual([
      "provider",
      "url",
    ]);
    const dimensions = apiModel.wc.types.find((t) => t.name === "Dimensions");
    expect(dimensions?.kind).toBe("interface");
    expect(dimensions?.members.map((m) => m.name).sort()).toEqual([
      "height",
      "heightWithUnits",
      "width",
      "widthWithUnits",
    ]);
  });
});
