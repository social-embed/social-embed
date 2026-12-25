import { describe, expect, it } from "vitest";
import { getHashedBundleName } from "../../plugins/vite-plugin-local-cdn";
import { getCdnUrls } from "./cdnSources";

describe("local CDN hashing and URLs", () => {
  it("produces deterministic 8-char content hashes that change with content", () => {
    const first = getHashedBundleName("o-embed", "console.log(1);");
    const repeat = getHashedBundleName("o-embed", "console.log(1);");
    const second = getHashedBundleName("o-embed", "console.log(2);");
    expect(first).toBe(repeat);
    expect(first).toMatch(/^o-embed\.[a-f0-9]{8}\.js$/);
    expect(second).not.toBe(first);
  });

  it("points raw CDN wc sources at OEmbedElement.standalone.js", () => {
    expect(getCdnUrls({ type: "unpkg" }).wc).toContain(
      "dist/OEmbedElement.standalone.js",
    );
    expect(getCdnUrls({ type: "jsdelivr" }).wc).toContain(
      "dist/OEmbedElement.standalone.js",
    );
    expect(getCdnUrls({ type: "cdn-dev" }).wc).toContain(
      "dist/OEmbedElement.standalone.js",
    );
    expect(getCdnUrls({ type: "esm-sh" }).wc).toBe(
      "https://esm.sh/@social-embed/wc",
    );
  });
});
