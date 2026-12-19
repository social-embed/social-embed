import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineHastPlugin } from "satteri";

interface ApiModelLinks {
  lib: { exports: Array<{ anchor: string; name: string }> };
  wc: {
    attributes: Array<{ anchor: string; name: string }>;
    className: string;
    cssProps: Array<{ anchor: string; name: string }>;
    methods: Array<{ anchor: string; name: string }>;
    tagName: string;
  };
}

const pluginDir = path.dirname(fileURLToPath(import.meta.url));
const modelPath = path.resolve(pluginDir, "../src/data/api-model.json");

function loadSymbolMap(customPath?: string): Map<string, string> {
  const model = JSON.parse(
    readFileSync(customPath ?? modelPath, "utf8"),
  ) as ApiModelLinks;
  const map = new Map<string, string>();
  for (const exp of model.lib.exports) {
    map.set(exp.name, `/lib/api-reference/#${exp.anchor}`);
  }
  map.set(model.wc.className, `/wc/api-reference/#${model.wc.className}`);
  map.set(`<${model.wc.tagName}>`, `/wc/api-reference/#${model.wc.className}`);
  for (const css of model.wc.cssProps) {
    map.set(css.name, `/wc/api-reference/#${css.anchor}`);
  }
  for (const method of model.wc.methods) {
    map.set(
      `${model.wc.className}.${method.name}`,
      `/wc/api-reference/#${method.anchor}`,
    );
    map.set(
      `${model.wc.className}.${method.name}()`,
      `/wc/api-reference/#${method.anchor}`,
    );
  }
  for (const attr of model.wc.attributes) {
    map.set(
      `${model.wc.className}.${attr.name}`,
      `/wc/api-reference/#${attr.anchor}`,
    );
  }
  return map;
}

const SKIP_PARENTS = new Set(["pre", "a", "h1", "h2", "h3", "h4", "h5", "h6"]);

export interface ApiLinkOptions {
  modelPath?: string;
  reportPath?: string;
}

/**
 * Sätteri hast plugin: links unambiguous inline `<code>` API mentions across
 * both `.md` and `.mdx` pages to their canonical API reference anchors.
 * Records unresolved explicit `api:<symbol>` mentions to `reportPath` (or
 * `SOCIAL_EMBED_API_LINK_REPORT`) for build-time verification.
 */
export function createSatteriApiLinks(options: ApiLinkOptions = {}) {
  const symbols = loadSymbolMap(options.modelPath);
  const reportFile =
    options.reportPath ?? process.env.SOCIAL_EMBED_API_LINK_REPORT;

  return () =>
    defineHastPlugin({
      before() {
        if (reportFile) {
          try {
            writeFileSync(reportFile, "", { flag: "a" });
          } catch {
            // Caller handles report path errors.
          }
        }
      },
      element: {
        filter: ["code"],
        visit(node, ctx) {
          const parent = ctx.parent(node);
          if (parent?.type === "element" && SKIP_PARENTS.has(parent.tagName)) {
            return;
          }
          const raw = ctx.textContent(node).trim();
          if (!raw) return;

          // Explicit checked reference: `api:<symbol>`
          if (raw.startsWith("api:")) {
            const target = raw.slice(4).replace(/\(\)$/, "");
            const href = symbols.get(target);
            if (!href) {
              if (reportFile) {
                appendFileSync(
                  reportFile,
                  `${JSON.stringify({ file: ctx.fileURL?.pathname ?? "", symbol: target })}\n`,
                );
              }
              return;
            }
            ctx.setProperty(node, "dataApiLink", target);
            ctx.wrapNode(node, {
              children: [],
              properties: { className: ["api-mention"], href },
              tagName: "a",
              type: "element",
            });
            return;
          }

          const lookupKey = raw.replace(/\(\)$/, "");
          const href = symbols.get(raw) ?? symbols.get(lookupKey);
          if (!href) return;
          ctx.wrapNode(node, {
            children: [],
            properties: { className: ["api-mention"], href },
            tagName: "a",
            type: "element",
          });
        },
      },
      name: "api-links",
    });
}

export const satteriApiLinks = createSatteriApiLinks();
