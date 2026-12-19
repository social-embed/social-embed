import { describe, expect, test } from "vitest";
import { hoistCodeStylesheet } from "./astro-code-stylesheet";

describe("hoistCodeStylesheet", () => {
  test("moves Expressive Code stylesheet link from body into head", () => {
    const html =
      '<html><head><title>Doc</title></head><body><div class="expressive-code"><link rel="stylesheet" href="/_astro/ec.abc123.css"><pre></pre></div></body></html>';

    const result = hoistCodeStylesheet(html);

    expect(result).toContain(
      '<title>Doc</title><link rel="stylesheet" href="/_astro/ec.abc123.css"></head>',
    );
    expect(result.slice(result.indexOf("<body"))).not.toContain(
      "ec.abc123.css",
    );
  });

  test("returns HTML unchanged when no Expressive Code stylesheet exists", () => {
    const html =
      "<html><head><title>Home</title></head><body><p>Hi</p></body></html>";
    expect(hoistCodeStylesheet(html)).toBe(html);
  });

  test("is idempotent when stylesheet is already hoisted into head", () => {
    const html =
      '<html><head><title>Doc</title></head><body><div class="expressive-code"><link rel="stylesheet" href="/_astro/ec.abc123.css"><pre></pre></div></body></html>';

    const once = hoistCodeStylesheet(html);
    const twice = hoistCodeStylesheet(once);

    expect(twice).toBe(once);
    expect(twice.match(/ec\.abc123\.css/g)?.length).toBe(1);
  });
});
