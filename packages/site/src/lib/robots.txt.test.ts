// @vitest-environment node

import type { APIContext } from "astro";
import { describe, expect, it } from "vitest";
import { GET } from "../pages/robots.txt";

describe("robots.txt endpoint", () => {
  it("derives Sitemap origin from Astro site and disallows /demo/ and /pagefind/", async () => {
    const response = await GET({
      site: new URL("https://preview.example.com"),
    } as APIContext);
    expect(response.headers.get("Content-Type")).toBe(
      "text/plain; charset=utf-8",
    );
    const text = await response.text();
    expect(text).toContain("Disallow: /demo/");
    expect(text).toContain("Disallow: /pagefind/");
    expect(text).toContain(
      "Sitemap: https://preview.example.com/sitemap-index.xml",
    );
  });
});
