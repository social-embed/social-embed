import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import { fromHtml } from "hast-util-from-html";

const DEFAULT_REQUIRED_EMBED_SLUGS = ["astro", "tiptap", "quill", "lexical"];

export interface SiteLinkCheckOptions {
  allowUnstagedExampleEmbeds?: boolean;
  requiredEmbedSlugs?: string[];
}

function walkHtml(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkHtml(full, out);
    else if (entry.name.endsWith(".html")) out.push(full);
  }
  return out;
}

function isInsideRoot(rootResolved: string, target: string): boolean {
  const resolved = path.resolve(target);
  return (
    resolved === rootResolved ||
    resolved.startsWith(`${rootResolved}${path.sep}`)
  );
}

function collectIdsAndHrefs(filePath: string): {
  hrefs: string[];
  ids: Set<string>;
} {
  const html = fs.readFileSync(filePath, "utf8");
  const tree = fromHtml(html);
  const ids = new Set<string>();
  const hrefs: string[] = [];

  const visit = (node: {
    children?: unknown[];
    properties?: Record<string, unknown>;
    tagName?: string;
    type?: string;
  }) => {
    if (node.type === "element") {
      const id = node.properties?.id;
      if (typeof id === "string" && id) ids.add(id);
      const name = node.properties?.name;
      if (node.tagName === "a" && typeof name === "string" && name) {
        ids.add(name);
      }
      if (node.tagName === "a" && typeof node.properties?.href === "string") {
        hrefs.push(node.properties.href);
      }
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        visit(child as typeof node);
      }
    }
  };
  visit(tree);
  return { hrefs, ids };
}

function resolveTarget(
  rootResolved: string,
  fromFile: string,
  cleanPath: string,
): string | null {
  if (!cleanPath) return fromFile;
  const raw = cleanPath.startsWith("/")
    ? path.resolve(rootResolved, cleanPath.slice(1))
    : path.resolve(path.dirname(fromFile), cleanPath);
  if (!isInsideRoot(rootResolved, raw)) return null;
  if (fs.existsSync(raw) && fs.statSync(raw).isFile()) return raw;
  const indexHtml = path.join(raw, "index.html");
  if (isInsideRoot(rootResolved, indexHtml) && fs.existsSync(indexHtml)) {
    return indexHtml;
  }
  const htmlSibling = `${raw}.html`;
  if (isInsideRoot(rootResolved, htmlSibling) && fs.existsSync(htmlSibling)) {
    return htmlSibling;
  }
  return null;
}

export function checkDistHtmlLinks(
  distDir: string,
  options: SiteLinkCheckOptions = {},
): { fileCount: number; failures: string[]; linkCount: number } {
  const rootResolved = path.resolve(distDir);
  const files = walkHtml(rootResolved).sort((a, b) => a.localeCompare(b));
  const parsed = new Map<string, { hrefs: string[]; ids: Set<string> }>();
  for (const file of files) {
    parsed.set(file, collectIdsAndHrefs(file));
  }

  const embedsDirExists = fs.existsSync(
    path.join(rootResolved, "examples-embed"),
  );
  const skipUnstagedEmbeds =
    options.allowUnstagedExampleEmbeds === true &&
    (options.requiredEmbedSlugs?.length ?? 0) === 0 &&
    !embedsDirExists;
  const unstagedEmbedPaths = new Set(
    DEFAULT_REQUIRED_EMBED_SLUGS.map((slug) => `/examples-embed/${slug}`),
  );

  const failures: string[] = [];
  let linkCount = 0;
  for (const file of files) {
    const rel = path.relative(rootResolved, file);
    const entry = parsed.get(file);
    if (!entry) continue;
    for (const rawHref of entry.hrefs) {
      if (
        !rawHref ||
        rawHref === "#" ||
        /^(?:https?:|mailto:|tel:|data:|javascript:)/i.test(rawHref)
      ) {
        continue;
      }
      linkCount += 1;
      const hashIdx = rawHref.indexOf("#");
      const pathPart = hashIdx === -1 ? rawHref : rawHref.slice(0, hashIdx);
      const fragment = hashIdx === -1 ? "" : rawHref.slice(hashIdx + 1);

      let cleanPath: string;
      let decodedFragment = "";
      try {
        cleanPath = decodeURIComponent(pathPart.split("?")[0]);
        decodedFragment = fragment ? decodeURIComponent(fragment) : "";
      } catch {
        failures.push(`${rel}: malformed URI encoding ${rawHref}`);
        continue;
      }

      const normalizedPath =
        cleanPath.length > 1 && cleanPath.endsWith("/")
          ? cleanPath.slice(0, -1)
          : cleanPath;
      if (skipUnstagedEmbeds && unstagedEmbedPaths.has(normalizedPath)) {
        continue;
      }

      const target = resolveTarget(rootResolved, file, cleanPath);
      if (!target) {
        failures.push(`${rel}: broken link ${rawHref}`);
        continue;
      }
      if (decodedFragment && target.endsWith(".html")) {
        const targetInfo = parsed.get(target);
        if (!targetInfo?.ids.has(decodedFragment)) {
          failures.push(
            `${rel}: missing anchor #${decodedFragment} (${rawHref})`,
          );
        }
      }
    }
  }

  for (const slug of options.requiredEmbedSlugs ?? []) {
    const embedIndex = path.join(
      rootResolved,
      "examples-embed",
      slug,
      "index.html",
    );
    if (!fs.existsSync(embedIndex)) {
      failures.push(
        `missing staged integration embed: examples-embed/${slug}/index.html`,
      );
    }
  }

  return { fileCount: files.length, failures, linkCount };
}

/**
 * Validates internal HTML links and `#anchors` across the built `dist/` output
 * (and, when `REQUIRE_EXAMPLES_EMBED=1`, confirms all integration sub-builds
 * were copied into `dist/examples-embed/`).
 */
export function siteLinkCheckIntegration(): AstroIntegration {
  return {
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        const distDir = fileURLToPath(dir);
        const requireEmbeds = process.env.REQUIRE_EXAMPLES_EMBED === "1";
        const result = checkDistHtmlLinks(distDir, {
          allowUnstagedExampleEmbeds: !requireEmbeds,
          requiredEmbedSlugs: requireEmbeds ? DEFAULT_REQUIRED_EMBED_SLUGS : [],
        });
        if (result.failures.length > 0) {
          throw new Error(
            `Site link check failed (${result.failures.length}):\n${result.failures.join("\n")}`,
          );
        }
        logger.info(
          `site-link-check: ok (${result.fileCount} html, ${result.linkCount} links)`,
        );
      },
    },
    name: "social-embed:site-link-check",
  };
}
