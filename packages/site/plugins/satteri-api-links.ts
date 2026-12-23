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

const GENERIC_MEMBER_NAMES = new Set([
  "allowfullscreen",
  "default",
  "frameborder",
  "height",
  "name",
  "provider",
  "title",
  "url",
  "width",
]);

function loadSymbolMap(customPath?: string): Map<string, string> {
  const model = JSON.parse(
    readFileSync(customPath ?? modelPath, "utf8"),
  ) as ApiModelLinks;
  const map = new Map<string, string>();
  const membersByName = new Map<
    string,
    Array<{ href: string; isMethod: boolean }>
  >();
  const recordMember = (name: string, href: string, isMethod: boolean) => {
    const list = membersByName.get(name) ?? [];
    list.push({ href, isMethod });
    membersByName.set(name, list);
  };
  let registryMembers: Array<{ kind?: string; name: string }> = [];
  let providerMembers: Array<{ kind?: string; name: string }> = [];
  const providerExportNames: string[] = [];

  for (const exp of model.lib.exports) {
    const providerSlug = PROVIDER_SLUG_BY_GROUP[exp.group];
    const baseSlug = providerSlug
      ? `providers/${providerSlug}/${exp.name}`
      : exp.group === "Universal"
        ? `universal/${exp.name}`
        : `registry/${exp.name}`;
    map.set(exp.name, `/lib/api-reference/${baseSlug}/`);
    if (exp.name === "EmbedProviderRegistry") {
      registryMembers = exp.members ?? [];
    } else if (exp.name === "EmbedProvider") {
      providerMembers = exp.members ?? [];
    } else if (providerSlug && exp.name.endsWith("Provider")) {
      providerExportNames.push(exp.name);
    }
    for (const m of exp.members ?? []) {
      const mHref = `/lib/api-reference/${baseSlug}/${m.name}/`;
      const isMethod = m.kind === "method";
      map.set(`${exp.name}.${m.name}`, mHref);
      if (isMethod) {
        map.set(`${exp.name}.${m.name}()`, mHref);
      }
      recordMember(m.name, mHref, isMethod);
    }
  }
  for (const m of registryMembers) {
    const href = `/lib/api-reference/registry/EmbedProviderRegistry/${m.name}/`;
    map.set(`defaultRegistry.${m.name}`, href);
    if (m.kind === "method") {
      map.set(`defaultRegistry.${m.name}()`, href);
    }
  }
  for (const m of providerMembers) {
    const href = `/lib/api-reference/registry/EmbedProvider/${m.name}/`;
    map.set(`provider.${m.name}`, href);
    if (m.kind === "method") {
      map.set(`provider.${m.name}()`, href);
    }
    for (const provName of providerExportNames) {
      map.set(`${provName}.${m.name}`, href);
      if (m.kind === "method") {
        map.set(`${provName}.${m.name}()`, href);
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
    recordMember(method.name, href, true);
  }
  for (const attr of model.wc.attributes) {
    const href = `/wc/api-reference/attributes/${attr.name}/`;
    map.set(`${model.wc.className}.${attr.name}`, href);
    recordMember(attr.name, href, false);
  }
  for (const prop of model.wc.properties ?? []) {
    const href = `/wc/api-reference/properties/${prop.name}/`;
    map.set(`${model.wc.className}.${prop.name}`, href);
    recordMember(prop.name, href, false);
  }
  for (const def of model.wc.staticDefaults ?? []) {
    const href = def.provider
      ? `/wc/api-reference/providers/${def.provider}/${def.name}/`
      : `/wc/api-reference/methods/${def.name}/`;
    map.set(`${model.wc.className}.${def.name}`, href);
    recordMember(def.name, href, false);
  }
  for (const t of model.wc.types ?? []) {
    const baseHref = `/wc/api-reference/types/${t.name}/`;
    map.set(t.name, baseHref);
    for (const m of t.members ?? []) {
      const mHref = `/wc/api-reference/types/${t.name}/${m.name}/`;
      const isMethod = m.kind === "method";
      map.set(`${t.name}.${m.name}`, mHref);
      if (isMethod) {
        map.set(`${t.name}.${m.name}()`, mHref);
      }
      recordMember(m.name, mHref, isMethod);
    }
  }
  for (const [name, hits] of membersByName.entries()) {
    if (hits.length !== 1 || map.has(name) || GENERIC_MEMBER_NAMES.has(name)) {
      continue;
    }
    const { href, isMethod } = hits[0];
    map.set(name, href);
    if (isMethod) {
      map.set(`${name}()`, href);
    }
  }
  return map;
}

const MERMAID_PACKAGE_LINKS = new Map<string, string>([
  ["@social-embed/lib", "/lib/"],
  ["@social-embed/wc", "/wc/"],
]);

const SKIP_PARENTS = new Set(["pre", "a", "h1", "h2", "h3", "h4", "h5", "h6"]);

function decodeHtmlEntities(value: string): string {
  return value
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function resolveApiSymbolHref(
  raw: string,
  symbols: Map<string, string>,
  extraLinks?: Map<string, string>,
): { href: string | undefined; isExplicit: boolean; target: string } {
  if (raw.startsWith("api:")) {
    const target = raw.slice(4).replace(/\(\)$/, "");
    return {
      href: symbols.get(target) ?? extraLinks?.get(target),
      isExplicit: true,
      target,
    };
  }

  const callMatch =
    /^([A-Za-z_$][A-Za-z0-9_$.]*)\([A-Za-z0-9_$,.\s?:]*\)$/.exec(raw);
  const lookupKey = callMatch ? callMatch[1] : raw;
  return {
    href:
      symbols.get(raw) ??
      symbols.get(lookupKey) ??
      extraLinks?.get(raw) ??
      extraLinks?.get(lookupKey),
    isExplicit: false,
    target: lookupKey,
  };
}

function isInsideAnchor(source: string, offset: number): boolean {
  const before = source.slice(0, offset);
  const lastOpen = Math.max(
    ...[...before.matchAll(/<a\b/gi)].map((m) => m.index),
    -1,
  );
  const lastClose = Math.max(
    ...[...before.matchAll(/<\/a>/gi)].map((m) => m.index),
    -1,
  );
  return lastOpen > lastClose;
}

export interface ApiLinkOptions {
  modelPath?: string;
  reportPath?: string;
}

/**
 * Sätteri hast plugin: links unambiguous inline `<code>` API mentions across
 * both `.md` and `.mdx` pages (and `<code>` tags inside Mermaid diagrams) to
 * their canonical API reference anchors.
 * Records unresolved explicit `api:<symbol>` mentions to `reportPath` (or
 * `SOCIAL_EMBED_API_LINK_REPORT`) for build-time verification.
 */
export function createSatteriApiLinks(options: ApiLinkOptions = {}) {
  const symbols = loadSymbolMap(options.modelPath);
  const getReportFile = () =>
    options.reportPath ?? process.env.SOCIAL_EMBED_API_LINK_REPORT;

  const reportUnresolved = (filePath: string, symbol: string) => {
    const reportFile = getReportFile();
    if (!reportFile) return;
    mkdirSync(path.dirname(reportFile), { recursive: true });
    appendFileSync(
      reportFile,
      `${JSON.stringify({ file: filePath, symbol })}\n`,
    );
  };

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
      element: [
        {
          filter: ["code"],
          visit(node, ctx) {
            const parent = ctx.parent(node);
            if (
              parent?.type === "element" &&
              SKIP_PARENTS.has(parent.tagName)
            ) {
              return;
            }
            const raw = ctx.textContent(node).trim();
            if (!raw) return;

            const { href, isExplicit, target } = resolveApiSymbolHref(
              raw,
              symbols,
            );
            if (!href) {
              if (isExplicit) {
                reportUnresolved(ctx.fileURL?.pathname ?? "", target);
              }
              return;
            }
            if (isExplicit) {
              ctx.setProperty(node, "dataApiLink", target);
            }
            ctx.wrapNode(node, {
              children: [],
              properties: { className: ["api-mention"], href },
              tagName: "a",
              type: "element",
            });
          },
        },
        {
          filter: ["pre"],
          visit(node, ctx) {
            const classNames = Array.isArray(node.properties?.className)
              ? node.properties.className
              : [];
            if (!classNames.includes("mermaid")) return;

            const source = ctx.textContent(node);
            const rewritten = source.replace(
              /<code>([^<]+)<\/code>/g,
              (match, inner: string, offset: number) => {
                if (isInsideAnchor(source, offset)) return match;
                const raw = decodeHtmlEntities(inner).trim();
                if (!raw) return match;

                const { href, isExplicit, target } = resolveApiSymbolHref(
                  raw,
                  symbols,
                  MERMAID_PACKAGE_LINKS,
                );
                if (!href) {
                  if (isExplicit) {
                    reportUnresolved(ctx.fileURL?.pathname ?? "", target);
                  }
                  return match;
                }
                const display = isExplicit
                  ? inner.replace(/^api:/, "").replace(/\(\)$/, "")
                  : inner;
                // Single quotes avoid breaking Mermaid double-quoted label syntax.
                return `<a class='api-mention' href='${href}'><code>${display}</code></a>`;
              },
            );
            if (rewritten !== source) {
              ctx.setField(node, "children", [
                { type: "text", value: rewritten },
              ]);
            }
          },
        },
      ],
      name: "api-links",
    });
}

export const satteriApiLinks = createSatteriApiLinks();
