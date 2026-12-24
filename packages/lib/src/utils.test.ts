import { describe, expect, it } from "vitest";
import { isValidUrl } from "./providers/generic"; // or wherever
import { defaultRegistry } from "./registry";
import { convertUrlToEmbedUrl, matcher } from "./utils";

describe("utils test", () => {
  it("should convert recognized URLs", () => {
    const result = convertUrlToEmbedUrl("https://youtu.be/abc123xyz00");
    expect(result).toMatch(/youtube\.com\/embed/);
  });

  it("should return empty for unknown", () => {
    const result = convertUrlToEmbedUrl("https://example.com/unknown");
    expect(result).toBe("");
  });

  it("should detect valid URLs", () => {
    expect(isValidUrl("https://apple.com")).toBe(true);
  });

  it("should reject javascript: URIs", () => {
    expect(isValidUrl("javascript:alert(1)")).toBe(false);
  });

  it("should reject data: URIs", () => {
    expect(isValidUrl("data:text/html,<h1>hi</h1>")).toBe(false);
  });

  it("should accept https: URLs", () => {
    expect(isValidUrl("https://example.com")).toBe(true);
  });

  it("should accept http: URLs", () => {
    expect(isValidUrl("http://example.com")).toBe(true);
  });

  it("returns empty string when a provider extracts an empty id", () => {
    const name = "EmptyIdTestProvider";
    defaultRegistry.register({
      canParseUrl: (url) => url.startsWith("https://empty-id.test/"),
      getEmbedUrlFromId: (id) => `https://empty-id.test/embed/${id}`,
      getIdFromUrl: () => "",
      name,
    });
    try {
      expect(convertUrlToEmbedUrl("https://empty-id.test/video")).toBe("");
    } finally {
      defaultRegistry.unregister(name);
    }
    expect(defaultRegistry.getProviderByName(name)).toBeUndefined();
  });

  it("matcher rejects non-strings, enforces length limit, and matches strings/RegExp", () => {
    expect(matcher("abc")("xxabcyy")).toBe(true);
    expect(matcher(/abc/)("xxabcyy")).toBe(true);
    expect(matcher("abc")(123 as unknown as string)).toBe(false);
    expect(matcher(/abc/)({ toString: () => "abc" } as unknown as string)).toBe(
      false,
    );
    expect(() => matcher("abc")("a".repeat(1001))).toThrow("URL too long");
  });
});
