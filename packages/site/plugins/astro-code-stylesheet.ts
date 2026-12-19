import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { AstroIntegration } from "astro";

/** Expressive Code's shared stylesheet, emitted as `ec.<hash>.css`. */
const CODE_STYLESHEET =
  /<link rel="stylesheet" href="[^"]*\/ec\.[A-Za-z0-9_-]+\.css"\s*\/?>/g;

/**
 * Move Expressive Code's stylesheet link from `<body>` into `<head>` so code
 * blocks paint styled on first frame with zero layout shift.
 */
export function hoistCodeStylesheet(html: string): string {
  const body = html.indexOf("<body");
  const end = html.indexOf("</head>");
  if (body < 0 || end < 0 || end > body) return html;
  const links = [...html.slice(body).matchAll(CODE_STYLESHEET)].map(
    ([link]) => link,
  );
  if (links.length === 0) return html;
  const [link] = links;
  const moved = html.slice(body).replace(CODE_STYLESHEET, "");
  const head = html.slice(0, end);
  if (head.includes(link)) {
    return `${head}${html.slice(end, body)}${moved}`;
  }
  return `${head}${link}${html.slice(end, body)}${moved}`;
}

/** Hoist Expressive Code's stylesheet into `<head>` on every built HTML page. */
export function codeStylesheetIntegration(): AstroIntegration {
  return {
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        const out = fileURLToPath(dir);
        let hoisted = 0;
        for (const file of (
          readdirSync(out, { recursive: true }) as string[]
        ).filter((entry) => entry.endsWith(".html"))) {
          const fullPath = join(out, file);
          const html = readFileSync(fullPath, "utf8");
          const next = hoistCodeStylesheet(html);
          if (next === html) continue;
          writeFileSync(fullPath, next);
          hoisted++;
        }
        logger.info(`${hoisted} pages hoist Expressive Code CSS into <head>`);
      },
    },
    name: "social-embed:code-stylesheet",
  };
}
