// @vitest-environment node

import { describe, expect, it } from "vitest";
import { headVerdict } from "./sitemap-heads";

describe("headVerdict", () => {
  it("lists indexable pages with matching canonical", () => {
    const html =
      '<html><head><meta name="robots" content="index, follow"><link rel="canonical" href="https://social-embed.org/lib/"></head><body></body></html>';
    expect(headVerdict(html, "https://social-embed.org/lib/")).toEqual({
      listed: true,
    });
  });

  it("excludes noindex, meta refresh redirects, and non-self canonicals", () => {
    expect(
      headVerdict(
        '<head><meta name="robots" content="noindex, nofollow"></head>',
        "https://social-embed.org/404/",
      ),
    ).toEqual({ listed: false, reason: "noindex" });

    expect(
      headVerdict(
        '<head><meta http-equiv="refresh" content="0;url=/wc/playground/"></head>',
        "https://social-embed.org/playground/",
      ),
    ).toEqual({ listed: false, reason: "redirect" });

    expect(
      headVerdict(
        '<head><link rel="canonical" href="https://social-embed.org/wc/playground/"></head>',
        "https://social-embed.org/playground/",
      ),
    ).toEqual({ listed: false, reason: "canonical" });
  });

  it("ignores meta tags quoted inside body prose", () => {
    const html =
      '<html><head><title>Doc</title></head><body><meta name="robots" content="noindex"></body></html>';
    expect(headVerdict(html, "https://social-embed.org/doc/")).toEqual({
      listed: true,
    });
  });
});
