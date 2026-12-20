import type { Graph, ListItem, Thing } from "schema-dts";

export const SITE_NAME = "social-embed";
export const REPO_URL = "https://github.com/social-embed/social-embed";
export const DEFAULT_DESCRIPTION =
  "Turn media URLs into embedded players with one <o-embed> web component or zero-dependency TypeScript library.";
export const SOCIAL_IMAGE_ALT =
  "social-embed — Turn media URLs into video IDs, embed URLs, or <o-embed> players";

export function serializeJsonLd(data: Graph): string {
  return JSON.stringify(data)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026")
    .replaceAll("\u2028", "\\u2028")
    .replaceAll("\u2029", "\\u2029");
}

function normalizePath(pathname: string): string {
  if (pathname === "/" || pathname === "") return "/";
  const withLead = pathname.startsWith("/") ? pathname : `/${pathname}`;
  if (withLead.endsWith("/") || /\.[^/]+$/.test(withLead)) return withLead;
  return `${withLead}/`;
}

export interface BreadcrumbItem {
  name: string;
  url: string;
}

/**
 * Build breadcrumbs using only real live routes (skipping virtual dirs like
 * `/wc/providers/` and `/wc/configuration/` that have no index page).
 */
export function buildBreadcrumbs(
  pathname: string,
  pageTitle: string,
  origin: string,
): BreadcrumbItem[] {
  const normalized = normalizePath(pathname);
  if (normalized === "/") return [];

  const items: BreadcrumbItem[] = [
    { name: "Home", url: new URL("/", origin).href },
  ];

  if (normalized.startsWith("/lib/")) {
    items.push({ name: "Library", url: new URL("/lib/", origin).href });
    if (
      normalized.startsWith("/lib/playground/") &&
      normalized !== "/lib/playground/"
    ) {
      items.push({
        name: "Library Playground",
        url: new URL("/lib/playground/", origin).href,
      });
    }
    if (normalized !== "/lib/") {
      items.push({ name: pageTitle, url: new URL(normalized, origin).href });
    }
    return items;
  }

  if (normalized.startsWith("/wc/")) {
    items.push({ name: "Web Component", url: new URL("/wc/", origin).href });
    if (
      normalized.startsWith("/wc/playground/") &&
      normalized !== "/wc/playground/"
    ) {
      items.push({
        name: "Web Component Playground",
        url: new URL("/wc/playground/", origin).href,
      });
    }
    if (normalized !== "/wc/") {
      items.push({ name: pageTitle, url: new URL(normalized, origin).href });
    }
    return items;
  }

  items.push({ name: pageTitle, url: new URL(normalized, origin).href });
  return items;
}

export interface SeoGraphInput {
  canonicalUrl: string;
  description: string;
  noindex?: boolean;
  ogType: "website" | "article";
  origin: string;
  pathname: string;
  title: string;
}

export function buildSeoGraph(input: SeoGraphInput): Graph | null {
  if (input.noindex) return null;

  const origin = input.origin.replace(/\/$/, "");
  const normalized = normalizePath(input.pathname);
  const ogImageUrl = new URL("/opengraph.png", `${origin}/`).href;
  const logoUrl = new URL("/logo-512.png", `${origin}/`).href;

  const graphNodes: Thing[] = [
    {
      "@id": `${origin}/#website`,
      "@type": "WebSite",
      about: { "@id": `${origin}/#software` },
      description: DEFAULT_DESCRIPTION,
      image: ogImageUrl,
      name: SITE_NAME,
      url: `${origin}/`,
    },
    {
      "@id": `${origin}/#software`,
      "@type": "SoftwareSourceCode",
      author: {
        "@type": "Person",
        name: "Tony Narlock",
        url: "https://tony.sh/",
      },
      codeRepository: REPO_URL,
      description: DEFAULT_DESCRIPTION,
      image: logoUrl,
      license: "https://opensource.org/licenses/MIT",
      name: SITE_NAME,
      programmingLanguage: ["TypeScript", "JavaScript", "HTML"],
      sameAs: [
        REPO_URL,
        "https://www.npmjs.com/package/@social-embed/lib",
        "https://www.npmjs.com/package/@social-embed/wc",
      ],
      url: `${origin}/`,
    },
  ];

  if (input.ogType === "article" && normalized !== "/") {
    const isApiRef = /(?:^|\/)(?:api-reference|api|reference)(?:\/|$)/.test(
      normalized,
    );
    graphNodes.push({
      "@id": `${input.canonicalUrl}#article`,
      "@type": isApiRef ? "APIReference" : "TechArticle",
      about: { "@id": `${origin}/#software` },
      description: input.description,
      headline: input.title,
      image: ogImageUrl,
      inLanguage: "en",
      isPartOf: { "@id": `${origin}/#website` },
      name: input.title,
      url: input.canonicalUrl,
    });

    const breadcrumbs = buildBreadcrumbs(normalized, input.title, `${origin}/`);
    if (breadcrumbs.length > 0) {
      const listItems: ListItem[] = breadcrumbs.map((crumb, idx) => ({
        "@type": "ListItem",
        item: crumb.url,
        name: crumb.name,
        position: idx + 1,
      }));
      graphNodes.push({
        "@id": `${input.canonicalUrl}#breadcrumb`,
        "@type": "BreadcrumbList",
        itemListElement: listItems,
      });
    }
  }

  return {
    "@context": "https://schema.org",
    "@graph": graphNodes,
  };
}
