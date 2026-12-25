import { describe, expect, it } from "vitest";
import {
  getHashedBundleName,
  rewriteSourceMappingUrl,
} from "../../plugins/vite-plugin-local-cdn";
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

  it("rewrites sourceMappingURL with or without trailing newline", () => {
    expect(
      rewriteSourceMappingUrl(
        "export {};\n//# sourceMappingURL=o-embed.js.map",
        "o-embed",
        "o-embed.deadbeef.js.map",
      ),
    ).toBe("export {};\n//# sourceMappingURL=o-embed.deadbeef.js.map");
    expect(
      rewriteSourceMappingUrl(
        "export {};\n//# sourceMappingURL=o-embed.js.map\n",
        "o-embed",
        "o-embed.deadbeef.js.map",
      ),
    ).toBe("export {};\n//# sourceMappingURL=o-embed.deadbeef.js.map\n");
    expect(
      rewriteSourceMappingUrl(
        "export {};\r\n//# sourceMappingURL=lib.js.map\r\n",
        "lib",
        "lib.12345678.js.map",
      ),
    ).toBe("export {};\r\n//# sourceMappingURL=lib.12345678.js.map\r\n");
  });
});
