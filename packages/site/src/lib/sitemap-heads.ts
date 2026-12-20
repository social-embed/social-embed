/**
 * Decide whether a sitemap should list a built page by inspecting its own `<head>`.
 * Excludes pages marked `noindex`, redirecting via `http-equiv="refresh"`,
 * or declaring a canonical URL that points elsewhere.
 */

const TAG = /<(meta|link)\b([^>]*)>/gi;

function attribute(tag: string, name: string): string | undefined {
  const match = new RegExp(
    `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    "i",
  ).exec(tag);
  return match ? (match[1] ?? match[2] ?? match[3]) : undefined;
}

function comparable(url: string): string {
  try {
    const { origin, pathname } = new URL(url);
    return `${origin}${pathname.replace(/\/+$/, "")}`;
  } catch {
    return url;
  }
}

export interface HeadVerdict {
  listed: boolean;
  reason?: "noindex" | "redirect" | "canonical";
}

export function headVerdict(html: string, url: string): HeadVerdict {
  const end = html.search(/<\/head\s*>/i);
  const head = end < 0 ? html : html.slice(0, end);
  let canonical: string | undefined;

  for (const match of head.matchAll(TAG)) {
    const element = match[1] ?? "";
    const attributes = match[2] ?? "";
    if (element.toLowerCase() === "meta") {
      const name = attribute(attributes, "name")?.toLowerCase();
      const equiv = attribute(attributes, "http-equiv")?.toLowerCase();
      if (equiv === "refresh") {
        return { listed: false, reason: "redirect" };
      }
      if (
        name === "robots" &&
        /\bnoindex\b/i.test(attribute(attributes, "content") ?? "")
      ) {
        return { listed: false, reason: "noindex" };
      }
    } else if (
      /\bcanonical\b/i.test(attribute(attributes, "rel") ?? "") &&
      canonical === undefined
    ) {
      canonical = attribute(attributes, "href");
    }
  }

  if (canonical !== undefined && comparable(canonical) !== comparable(url)) {
    return { listed: false, reason: "canonical" };
  }

  return { listed: true };
}
