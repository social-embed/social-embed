import { closeSync, openSync, readSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { headVerdict } from "../src/lib/sitemap-heads";

const HEAD_BYTES = 262_144;

function readHead(file: string): string {
  const fd = openSync(file, "r");
  try {
    const buffer = Buffer.alloc(HEAD_BYTES);
    const bytesRead = readSync(fd, buffer, 0, HEAD_BYTES, 0);
    return buffer.subarray(0, bytesRead).toString("utf8");
  } finally {
    closeSync(fd);
  }
}

function readPageHead(outDir: string, pathname: string): string | null {
  const rel = pathname.replace(/^\/+/, "").replace(/\/+$/, "");
  const candidates =
    rel === ""
      ? [path.join(outDir, "index.html")]
      : [
          path.join(outDir, rel, "index.html"),
          path.join(outDir, `${rel}.html`),
        ];
  for (const file of candidates) {
    try {
      return readHead(file);
    } catch {
      // Try next file layout (Astro emits both `foo/index.html` and `404.html`).
    }
  }
  return null;
}

function normalizeKey(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "") || "/"}`;
  } catch {
    return url;
  }
}

/**
 * Record pages whose own `<head>` excludes them from the sitemap.
 * Register before `@astrojs/sitemap` so `astro:build:done` runs first.
 */
export function pageHeads(site: string) {
  const unlisted = new Set<string>();
  const root = new URL("/", site);
  const integration: AstroIntegration = {
    hooks: {
      "astro:build:done": ({ dir, logger, pages }) => {
        const outDir = fileURLToPath(dir);
        for (const { pathname } of pages) {
          const html = readPageHead(outDir, pathname);
          if (html === null) continue;
          const url = new URL(pathname.replace(/^\/+/, ""), root).href;
          if (!headVerdict(html, url).listed) {
            unlisted.add(normalizeKey(url));
          }
        }
        logger.info(
          `${unlisted.size} pages excluded from sitemap by their own <head>`,
        );
      },
    },
    name: "social-embed:sitemap-heads",
  };
  return {
    integration,
    listed: (url: string) => !unlisted.has(normalizeKey(url)),
  };
}
