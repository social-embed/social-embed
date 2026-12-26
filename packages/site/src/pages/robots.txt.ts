import type { APIRoute } from "astro";

/**
 * Dynamic robots.txt deriving the Sitemap origin from Astro's `site` config
 * so preview builds never advertise the production sitemap URL.
 */
export const GET: APIRoute = ({ site }) => {
  const sitemapUrl = site
    ? new URL("/sitemap-index.xml", site).href
    : "/sitemap-index.xml";
  const body = `User-agent: *
Allow: /
Disallow: /demo/
Disallow: /examples-embed/
Disallow: /pagefind/

Sitemap: ${sitemapUrl}
`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
