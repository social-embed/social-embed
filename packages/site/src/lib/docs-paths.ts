/**
 * Single owner for docs route slugs and Markdown twin paths.
 */

export function isIndexSource(filePath: string | undefined): boolean {
  if (!filePath) return false;
  return /(^|\/)(?:\d+-)?index\.mdx?$/i.test(filePath);
}

export function slugFromEntryId(id: string): string {
  let slug = id
    .replace(/\.(mdx?|md)$/, "")
    .split("/")
    .map((part) => part.replace(/^\d+-/, ""))
    .join("/");

  if (slug.endsWith("/index") || slug.endsWith("/00-index")) {
    slug = slug.replace(/\/?00-index$/, "").replace(/\/?index$/, "");
  }
  if (slug === "00-index" || slug === "index") {
    slug = "";
  }
  return slug;
}

export function pathnameFromEntryId(id: string): string {
  const slug = slugFromEntryId(id);
  return slug ? `/${slug}/` : "/";
}

export function markdownPath(pathname: string, isIndex = false): string {
  const clean = pathname.replace(/^\/+/, "").replace(/\/+$/, "");
  if (!clean) return "/index.md";
  return isIndex ? `/${clean}/index.md` : `/${clean}.md`;
}
