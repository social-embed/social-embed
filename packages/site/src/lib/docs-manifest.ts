import { getCollection, render } from "astro:content";
import apiModel from "../data/api-model.json";
import { isIndexSource, markdownPath, pathnameFromEntryId } from "./docs-paths";

export interface DocHeading {
  id: string;
  level: number;
  text: string;
}

export interface DocPageRecord {
  description?: string;
  headings: DocHeading[];
  isIndex: boolean;
  markdownUrl: string;
  pathname: string;
  section: string;
  title: string;
  url: string;
}

export interface DocsManifest {
  agentEntrypoints: {
    llms: string;
    llmsFull: string;
    manifest: string;
  };
  description: string;
  name: string;
  pages: Array<{
    description?: string;
    headings: DocHeading[];
    markdownUrl: string;
    section: string;
    title: string;
    url: string;
  }>;
  sourceRepository: string;
  url: string;
}

export const SITE_SUMMARY =
  "Turn YouTube, YouTube Shorts, Vimeo, Spotify, Loom, Wistia, EdPuzzle, and DailyMotion URLs into video IDs, iframe embed URLs, or <o-embed> players. No API key, no server.";

function sectionForPathname(pathname: string): string {
  if (pathname === "/") return "Overview";
  if (pathname.startsWith("/lib/")) return "Library (@social-embed/lib)";
  if (pathname.startsWith("/wc/providers/")) return "Web Component Providers";
  if (pathname.startsWith("/wc/configuration/")) {
    return "Web Component Configuration";
  }
  if (pathname.startsWith("/wc/")) return "Web Component (@social-embed/wc)";
  return "Getting Started";
}

export function apiReferenceRecords(origin: string): DocPageRecord[] {
  const baseOrigin = origin.replace(/\/$/, "");
  const libGroups: string[] = [];
  for (const exp of apiModel.lib.exports) {
    if (!libGroups.includes(exp.group)) libGroups.push(exp.group);
  }
  const wc = apiModel.wc;
  return [
    {
      description:
        "Source-generated API reference for @social-embed/lib exports, provider helpers, EmbedProvider, and EmbedProviderRegistry.",
      headings: [
        { id: "index", level: 2, text: "Symbol index" },
        ...libGroups.map((group) => ({
          id: group.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-"),
          level: 2,
          text: group,
        })),
      ],
      isIndex: false,
      markdownUrl: `${baseOrigin}${markdownPath("/lib/api-reference/", false)}`,
      pathname: "/lib/api-reference/",
      section: sectionForPathname("/lib/api-reference/"),
      title: "@social-embed/lib API reference",
      url: `${baseOrigin}/lib/api-reference/`,
    },
    {
      description:
        "Source-generated API reference for <o-embed> attributes, CSS custom properties, slots, static defaults, and OEmbedElement methods.",
      headings: [
        { id: wc.className, level: 2, text: wc.className },
        { id: "attributes", level: 2, text: "Attributes" },
        {
          id: "css-custom-properties",
          level: 2,
          text: "CSS custom properties",
        },
        { id: "slots", level: 2, text: "Slots" },
        { id: "default-dimensions", level: 2, text: "Default dimensions" },
        { id: "properties", level: 2, text: "Properties" },
        { id: "methods", level: 2, text: "Methods" },
      ],
      isIndex: false,
      markdownUrl: `${baseOrigin}${markdownPath("/wc/api-reference/", false)}`,
      pathname: "/wc/api-reference/",
      section: sectionForPathname("/wc/api-reference/"),
      title: "<o-embed> API reference",
      url: `${baseOrigin}/wc/api-reference/`,
    },
  ];
}

export async function loadDocRecords(origin: string): Promise<DocPageRecord[]> {
  const baseOrigin = origin.replace(/\/$/, "");
  const entries = await getCollection("docs");
  const records: DocPageRecord[] = [
    {
      description: SITE_SUMMARY,
      headings: [],
      isIndex: true,
      markdownUrl: `${baseOrigin}${markdownPath("/", true)}`,
      pathname: "/",
      section: "Overview",
      title: "social-embed",
      url: `${baseOrigin}/`,
    },
    ...apiReferenceRecords(baseOrigin),
  ];

  for (const entry of entries) {
    const pathname = pathnameFromEntryId(entry.id);
    const isIndex = isIndexSource(entry.filePath ?? entry.id);
    const { headings } = await render(entry);
    const displayTitle = entry.data.pageTitle ?? entry.data.title;
    records.push({
      description: entry.data.description,
      headings: headings.map((h) => ({
        id: h.slug,
        level: h.depth,
        text: h.text,
      })),
      isIndex,
      markdownUrl: `${baseOrigin}${markdownPath(pathname, isIndex)}`,
      pathname,
      section: sectionForPathname(pathname),
      title: displayTitle,
      url: `${baseOrigin}${pathname}`,
    });
  }

  const sectionOrder = [
    "Overview",
    "Getting Started",
    "Library (@social-embed/lib)",
    "Web Component (@social-embed/wc)",
    "Web Component Configuration",
    "Web Component Providers",
  ];
  records.sort((a, b) => {
    const sDiff =
      sectionOrder.indexOf(a.section) - sectionOrder.indexOf(b.section);
    if (sDiff !== 0) return sDiff;
    return a.pathname.localeCompare(b.pathname);
  });

  return records;
}

export function buildDocsManifest(
  origin: string,
  pages: DocPageRecord[],
): DocsManifest {
  const baseOrigin = origin.replace(/\/$/, "");
  return {
    agentEntrypoints: {
      llms: "/llms.txt",
      llmsFull: "/llms-full.txt",
      manifest: "/docs.json",
    },
    description: SITE_SUMMARY,
    name: "social-embed",
    pages: pages.map((p) => ({
      ...(p.description ? { description: p.description } : {}),
      headings: p.headings,
      markdownUrl: p.markdownUrl,
      section: p.section,
      title: p.title,
      url: p.url,
    })),
    sourceRepository: "https://github.com/social-embed/social-embed",
    url: `${baseOrigin}/`,
  };
}

export function buildLlmsTxt(origin: string, pages: DocPageRecord[]): string {
  const baseOrigin = origin.replace(/\/$/, "");
  const out: string[] = ["# social-embed", "", `> ${SITE_SUMMARY}`, ""];

  const sections: string[] = [];
  for (const page of pages) {
    if (!sections.includes(page.section)) sections.push(page.section);
  }

  for (const section of sections) {
    out.push(`## ${section}`, "");
    for (const page of pages.filter((p) => p.section === section)) {
      const desc = page.description ? `: ${page.description}` : "";
      out.push(`- [${page.title}](${page.url})${desc}`);
    }
    out.push("");
  }

  out.push(
    "## Optional",
    "",
    `- [Full documentation text](${baseOrigin}/llms-full.txt): All documentation pages combined into one Markdown fetch.`,
    `- [Documentation manifest](${baseOrigin}/docs.json): Structured JSON index with headings and per-page Markdown URLs.`,
    "",
  );

  return out.join("\n");
}
