import {
  appendFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineHastPlugin } from "satteri";

interface ApiModelLinks {
  lib: {
    exports: Array<{
      group: string;
      members?: Array<{ kind?: string; name: string }>;
      name: string;
    }>;
  };
  wc: {
    attributes: Array<{ name: string }>;
    className: string;
    cssProps: Array<{ name: string }>;
    methods: Array<{ name: string; provider?: string }>;
    properties?: Array<{ name: string }>;
    slots?: Array<{ name: string }>;
    staticDefaults?: Array<{ name: string; provider?: string }>;
    tagName: string;
    types?: Array<{
      members?: Array<{ kind?: string; name: string }>;
      name: string;
    }>;
  };
}

const PROVIDER_SLUG_BY_GROUP: Record<string, string> = {
  DailyMotion: "dailymotion",
  EdPuzzle: "edpuzzle",
  Loom: "loom",
  Spotify: "spotify",
  Vimeo: "vimeo",
  Wistia: "wistia",
  YouTube: "youtube",
};

const pluginDir = path.dirname(fileURLToPath(import.meta.url));
const modelPath = path.resolve(pluginDir, "../src/data/api-model.json");

function loadSymbolMap(customPath?: string): Map<string, string> {
  const model = JSON.parse(
    readFileSync(customPath ?? modelPath, "utf8"),
  ) as ApiModelLinks;
  const map = new Map<string, string>();
  for (const exp of model.lib.exports) {
    const providerSlug = PROVIDER_SLUG_BY_GROUP[exp.group];
    const baseSlug = providerSlug
      ? `providers/${providerSlug}/${exp.name}`
      : exp.group === "Universal"
        ? `universal/${exp.name}`
        : `registry/${exp.name}`;
    map.set(exp.name, `/lib/api-reference/${baseSlug}/`);
    for (const m of exp.members ?? []) {
      const mHref = `/lib/api-reference/${baseSlug}/${m.name}/`;
      map.set(`${exp.name}.${m.name}`, mHref);
      if (m.kind === "method") {
        map.set(`${exp.name}.${m.name}()`, mHref);
      }
    }
  }
  const wcRootHref = `/wc/api-reference/${model.wc.className}/`;
  map.set(model.wc.className, wcRootHref);
  map.set(`<${model.wc.tagName}>`, wcRootHref);
  for (const css of model.wc.cssProps) {
    const clean = css.name.replace(/^--/, "");
    map.set(css.name, `/wc/api-reference/css-properties/${clean}/`);
  }
  for (const method of model.wc.methods) {
    const href = method.provider
      ? `/wc/api-reference/providers/${method.provider}/${method.name}/`
      : `/wc/api-reference/methods/${method.name}/`;
    map.set(`${model.wc.className}.${method.name}`, href);
    map.set(`${model.wc.className}.${method.name}()`, href);
  }
  for (const attr of model.wc.attributes) {
    map.set(
      `${model.wc.className}.${attr.name}`,
      `/wc/api-reference/attributes/${attr.name}/`,
    );
  }
  for (const prop of model.wc.properties ?? []) {
    map.set(
      `${model.wc.className}.${prop.name}`,
      `/wc/api-reference/properties/${prop.name}/`,
    );
  }
  for (const def of model.wc.staticDefaults ?? []) {
    const href = def.provider
      ? `/wc/api-reference/providers/${def.provider}/${def.name}/`
      : `/wc/api-reference/methods/${def.name}/`;
    map.set(`${model.wc.className}.${def.name}`, href);
  }
  for (const t of model.wc.types ?? []) {
    const baseHref = `/wc/api-reference/types/${t.name}/`;
    map.set(t.name, baseHref);
    for (const m of t.members ?? []) {
      const mHref = `/wc/api-reference/types/${t.name}/${m.name}/`;
      map.set(`${t.name}.${m.name}`, mHref);
      if (m.kind === "method") {
        map.set(`${t.name}.${m.name}()`, mHref);
      }
    }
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
  const getReportFile = () =>
    options.reportPath ?? process.env.SOCIAL_EMBED_API_LINK_REPORT;

  return () =>
    defineHastPlugin({
      before() {
        const reportFile = getReportFile();
        if (reportFile) {
          try {
            mkdirSync(path.dirname(reportFile), { recursive: true });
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
              const reportFile = getReportFile();
              if (reportFile) {
                mkdirSync(path.dirname(reportFile), { recursive: true });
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
