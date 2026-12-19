import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";
import {
  extractContentMarkdown,
  extractHtmlDescription,
  extractHtmlTitle,
  markdownDocument,
} from "../src/lib/html-to-markdown";

function findAttr(tag: string, name: string): string | undefined {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const match = re.exec(tag);
  return match ? (match[1] ?? match[2]) : undefined;
}

/**
 * Converts every built HTML page that advertises `<link rel="alternate" type="text/markdown">`
 * into a sibling `.md` twin, builds `llms-full.txt` from those exact twins,
 * and fails the build if any alternate link has no file on disk.
 */
export function markdownTwinsIntegration(): AstroIntegration {
  let siteOrigin = "https://social-embed.org";
  return {
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        const outDir = fileURLToPath(dir);
        const htmlFiles = (readdirSync(outDir, { recursive: true }) as string[])
          .filter((f) => f.endsWith(".html"))
          .sort();

        const missing: string[] = [];
        const fullSections: string[] = [
          "# social-embed",
          "",
          "> Full documentation text generated from resolved HTML pages.",
        ];
        let written = 0;

        for (const relHtml of htmlFiles) {
          const html = readFileSync(path.join(outDir, relHtml), "utf8");
          const headEnd = html.indexOf("</head>");
          const head = headEnd >= 0 ? html.slice(0, headEnd) : html;
          const altLink = [...head.matchAll(/<link\b[^>]*>/gi)]
            .map((m) => m[0])
            .find(
              (tag) =>
                findAttr(tag, "rel") === "alternate" &&
                findAttr(tag, "type") === "text/markdown",
            );
          const href = altLink ? findAttr(altLink, "href") : undefined;
          if (!href) continue;

          const relTarget = href.startsWith("http")
            ? new URL(href).pathname.replace(/^\/+/, "")
            : href.replace(/^\/+/, "");
          const targetPath = path.join(outDir, decodeURIComponent(relTarget));
          const routePath =
            relHtml === "index.html"
              ? "/"
              : `/${relHtml.replace(/index\.html$/, "")}`;
          const pageUrl = new URL(routePath, `${siteOrigin}/`).href;

          const doc = markdownDocument({
            body: extractContentMarkdown(html),
            description: extractHtmlDescription(html),
            title: extractHtmlTitle(html),
            url: pageUrl,
          });

          mkdirSync(path.dirname(targetPath), { recursive: true });
          writeFileSync(targetPath, doc);
          written += 1;

          if (!existsSync(targetPath)) {
            missing.push(`${relHtml} -> ${href}`);
          } else {
            fullSections.push("", "---", "", doc.trim());
          }
        }

        if (missing.length > 0) {
          throw new Error(
            `Missing Markdown twins for alternate links:\n${missing.join("\n")}`,
          );
        }

        writeFileSync(
          path.join(outDir, "llms-full.txt"),
          `${fullSections.join("\n")}\n`,
        );
        logger.info(`Wrote ${written} Markdown twins and llms-full.txt`);
      },
      "astro:config:done": ({ config }) => {
        if (config.site) siteOrigin = config.site.replace(/\/$/, "");
      },
    },
    name: "social-embed:markdown-twins",
  };
}
