// @vitest-environment node

import { loadRenderers } from "astro:container";
import { getContainerRenderer } from "@astrojs/react/container-renderer";
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import { describe, expect, it } from "vitest";
import MarkdownLayout from "../layouts/MarkdownLayout.astro";
import { buildBreadcrumbs, buildSeoGraph, serializeJsonLd } from "./seo";

describe("seo", () => {
  it("builds breadcrumbs skipping virtual directories without index pages", () => {
    const crumbs = buildBreadcrumbs(
      "/wc/providers/youtube/",
      "YouTube",
      "https://social-embed.org/",
    );
    expect(crumbs).toEqual([
      { name: "Home", url: "https://social-embed.org/" },
      { name: "Web Component", url: "https://social-embed.org/wc/" },
      {
        name: "YouTube",
        url: "https://social-embed.org/wc/providers/youtube/",
      },
    ]);
  });

  it("emits APIReference JSON-LD for API reference routes", () => {
    const graph = buildSeoGraph({
      canonicalUrl: "https://social-embed.org/lib/api-reference/",
      description: "API reference",
      ogType: "article",
      origin: "https://social-embed.org",
      pathname: "/lib/api-reference/",
      title: "API reference",
    });
    const parsed = JSON.parse(JSON.stringify(graph)) as {
      "@graph": Array<{ "@type"?: string }>;
    };
    const types = parsed["@graph"].map((n) => n["@type"]);
    expect(types).toContain("APIReference");
    expect(types).toContain("BreadcrumbList");
  });

  it("returns null for noindex pages and escapes script-closing sequences", () => {
    expect(
      buildSeoGraph({
        canonicalUrl: "https://social-embed.org/404/",
        description: "Not found",
        noindex: true,
        ogType: "website",
        origin: "https://social-embed.org",
        pathname: "/404/",
        title: "404",
      }),
    ).toBeNull();

    const escaped = serializeJsonLd({
      "@context": "https://schema.org",
      "@graph": [
        { "@type": "WebSite", name: "</script><script>alert(1)</script>" },
      ],
    });
    expect(escaped).not.toContain("</script>");
    expect(escaped).toContain("\\u003c/script\\u003e");
  });

  it("renders OG/Twitter/icon/manifest/theme-color/JSON-LD tags in MarkdownLayout", async () => {
    const renderers = await loadRenderers([getContainerRenderer()]);
    const container = await AstroContainer.create({
      astroConfig: { site: "https://social-embed.org" },
      renderers,
    });
    const html = await container.renderToString(MarkdownLayout, {
      props: {
        frontmatter: {
          description: "Test doc",
          title: "YouTube",
        },
      },
      request: new Request("https://social-embed.org/wc/providers/youtube/"),
      slots: { default: "<p>Body</p>" },
    });

    expect(html).toContain('property="og:type" content="article"');
    expect(html).toContain(
      'property="og:image" content="https://social-embed.org/opengraph.png"',
    );
    expect(html).toContain('name="twitter:card" content="summary_large_image"');
    expect(html).toContain('rel="manifest" href="/site.webmanifest"');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('name="theme-color"');
    const match = html.match(
      /<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/,
    );
    expect(match).not.toBeNull();
    const jsonLd = JSON.parse(match?.[1] ?? "{}") as {
      "@graph": Array<{
        "@type"?: string;
        itemListElement?: Array<{ item: string; name: string }>;
      }>;
    };
    const breadcrumb = jsonLd["@graph"].find(
      (n) => n["@type"] === "BreadcrumbList",
    );
    expect(breadcrumb?.itemListElement?.map((i) => i.item)).toEqual([
      "https://social-embed.org/",
      "https://social-embed.org/wc/",
      "https://social-embed.org/wc/providers/youtube/",
    ]);
    expect(jsonLd["@graph"].some((n) => n["@type"] === "TechArticle")).toBe(
      true,
    );
  });
});
