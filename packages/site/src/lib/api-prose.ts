import type { SymbolLinkMap } from "./api-catalog";

export interface ProseItem {
  children: ProseItem[];
  text: string;
}

export type TableAlign = "left" | "center" | "right" | undefined;

export type ProseBlock =
  | { kind: "p"; text: string }
  | { code: string; kind: "code"; lang: string }
  | { items: ProseItem[]; kind: "ul" }
  | { items: ProseItem[]; kind: "ol"; start: number }
  | { kind: "rubric"; text: string }
  | { align: TableAlign[]; head: string[]; kind: "table"; rows: string[][] };

export type InlineSpan =
  | { kind: "text"; text: string }
  | { kind: "code"; text: string }
  | { kind: "strong"; text: string }
  | { kind: "emphasis"; text: string }
  | {
      code?: boolean;
      external?: boolean;
      href: string;
      kind: "link";
      mention?: boolean;
      text: string;
      title?: string;
    };

const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;

function tableCells(line: string): string[] {
  const cells: string[] = [];
  let cell = "";
  let fence = 0;
  const text = line
    .trim()
    .replace(/^\|/, "")
    .replace(/(?<!\\)\|$/, "");
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (ch === "\\" && text[i + 1] === "|") {
      cell += "|";
      i += 1;
      continue;
    }
    if (ch === "`") {
      let run = 1;
      while (text[i + run] === "`") run += 1;
      fence = fence === run ? 0 : fence || run;
      cell += "`".repeat(run);
      i += run - 1;
      continue;
    }
    if (ch === "|" && !fence) {
      cells.push(cell.trim());
      cell = "";
      continue;
    }
    cell += ch;
  }
  cells.push(cell.trim());
  return cells;
}

function tableAlign(rule: string): TableAlign[] {
  return tableCells(rule).map((cell) =>
    cell.startsWith(":") && cell.endsWith(":")
      ? "center"
      : cell.endsWith(":")
        ? "right"
        : cell.startsWith(":")
          ? "left"
          : undefined,
  );
}

/**
 * Group Markdown doc-comment text into paragraphs, lists, fenced code blocks,
 * headings/rubrics, and GFM pipe tables. Preserves indented continuation lines
 * inside list items.
 */
export function parseApiProse(source: string): ProseBlock[] {
  const blocks: ProseBlock[] = [];
  const lines = source.split("\n");
  let para: string[] = [];
  let stack: Array<{
    indent: number;
    items: ProseItem[];
    kind: "ol" | "ul";
    start?: number;
  }> = [];

  const flushPara = () => {
    const joined = para.join(" ").replace(/\s+/g, " ").trim();
    if (joined) blocks.push({ kind: "p", text: joined });
    para = [];
  };

  const flushList = () => {
    if (stack.length > 0) {
      const root = stack[0];
      blocks.push(
        root.kind === "ol"
          ? { items: root.items, kind: "ol", start: root.start ?? 1 }
          : { items: root.items, kind: "ul" },
      );
    }
    stack = [];
  };

  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    const fence = /^ {0,3}(`{3,}|~{3,})([^`~]*)$/.exec(raw);
    if (fence) {
      flushPara();
      flushList();
      const code: string[] = [];
      const close = new RegExp(
        `^ {0,3}${fence[1][0]}{${fence[1].length},}\\s*$`,
      );
      while (++i < lines.length && !close.test(lines[i])) code.push(lines[i]);
      blocks.push({
        code: code.join("\n"),
        kind: "code",
        lang: fence[2].trim().split(/\s+/)[0] || "text",
      });
      continue;
    }

    const heading = /^\s*#{1,4}\s+(\S.*)$/.exec(raw);
    if (heading) {
      flushPara();
      flushList();
      blocks.push({ kind: "rubric", text: heading[1].trim() });
      continue;
    }

    if (/^\s*\|/.test(raw) && TABLE_RULE.test(lines[i + 1] ?? "")) {
      flushPara();
      flushList();
      const head = tableCells(raw);
      const align = tableAlign(lines[++i]);
      const rows: string[][] = [];
      while (i + 1 < lines.length && /^\s*\|/.test(lines[i + 1])) {
        const cells = tableCells(lines[++i]);
        rows.push(head.map((_, n) => cells[n] ?? ""));
      }
      blocks.push({ align, head, kind: "table", rows });
      continue;
    }

    const bullet = /^(\s*)(?:([-*+])|(\d+)[.)])\s+(.*)$/.exec(raw);
    if (bullet) {
      flushPara();
      const indent = bullet[1].length;
      const kind: "ol" | "ul" = bullet[2] ? "ul" : "ol";
      const start = bullet[3] ? Number(bullet[3]) : undefined;
      const item: ProseItem = { children: [], text: bullet[4].trim() };
      while (stack.length > 0 && indent < stack[stack.length - 1].indent) {
        stack.pop();
      }
      if (
        stack.length > 0 &&
        indent === stack[stack.length - 1].indent &&
        kind !== stack[stack.length - 1].kind
      ) {
        flushList();
      }
      if (stack.length === 0) {
        stack.push({ indent, items: [item], kind, start });
      } else if (indent > stack[stack.length - 1].indent) {
        const parent = stack[stack.length - 1].items.at(-1);
        if (parent) {
          stack.push({ indent, items: parent.children, kind, start });
          stack[stack.length - 1].items.push(item);
        }
      } else {
        stack[stack.length - 1].items.push(item);
      }
      continue;
    }

    if (!raw.trim()) {
      flushPara();
      continue;
    }

    if (stack.length > 0) {
      if (/^\S/.test(raw)) {
        flushList();
      } else {
        const last = stack[stack.length - 1].items.at(-1);
        if (last) last.text += ` ${raw.trim()}`;
        continue;
      }
    }

    para.push(raw.trim());
  }

  flushPara();
  flushList();
  return blocks;
}

const INLINE_RE =
  /(\{@link(?:plain|code)?\s+[^}]+\}|\{@(?:code|literal)\s+[^}]+\}|\[`?[^\]]+?`?\]\((?:https?:\/\/|\/|#)[^)\s]+\)|`[^`]+`|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/g;

function resolveSymbolLink(
  target: string,
  links: SymbolLinkMap,
  contextOwner?: string,
) {
  const clean = target.replace(/\(\)$/, "");
  const callCallee =
    /^([A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?)\([^)]*\)$/.exec(target)?.[1];
  if (contextOwner) {
    const owned =
      links.get(`${contextOwner}.${target}`) ??
      links.get(`${contextOwner}.${clean}`) ??
      (callCallee ? links.get(`${contextOwner}.${callCallee}`) : undefined);
    if (owned) return owned;
  }
  return (
    links.get(target) ??
    links.get(clean) ??
    (callCallee ? links.get(callCallee) : undefined)
  );
}

export interface TokenizeInlineOptions {
  contextOwner?: string;
  currentHref?: string;
  linkSymbols?: boolean;
}

/**
 * Tokenize inline Markdown, TSDoc `{@link}` / `{@code}` tags, and
 * unambiguous backticked symbol mentions into renderable spans.
 */
export function tokenizeApiInline(
  text: string,
  links: SymbolLinkMap,
  contextOwnerOrOptions?: string | TokenizeInlineOptions,
): InlineSpan[] {
  const opts: TokenizeInlineOptions =
    typeof contextOwnerOrOptions === "string"
      ? { contextOwner: contextOwnerOrOptions }
      : (contextOwnerOrOptions ?? {});
  const { contextOwner, currentHref, linkSymbols = true } = opts;
  const normalizedCurrent = currentHref?.replace(/\/?$/, "/");
  const isSelf = (href: string) =>
    Boolean(
      normalizedCurrent && href.replace(/\/?$/, "/") === normalizedCurrent,
    );

  const spans: InlineSpan[] = [];
  let cursor = 0;

  for (const match of text.matchAll(INLINE_RE)) {
    const idx = match.index ?? 0;
    if (idx > cursor) {
      spans.push({ kind: "text", text: text.slice(cursor, idx) });
    }
    const token = match[0];

    if (token.startsWith("{@link")) {
      const parsed =
        /^\{@(link(?:plain|code)?)\s+([^}\s|]+)(?:(?:\s*\|\s*|\s+)([^}]+))?\}$/.exec(
          token,
        );
      if (parsed) {
        const [, tagKind, target, label] = parsed;
        const display = (label ?? target).trim();
        const isCode = tagKind !== "linkplain";
        if (/^https?:\/\//i.test(target)) {
          spans.push({
            code: isCode && !label,
            external: true,
            href: target,
            kind: "link",
            text: display,
          });
        } else {
          const hit = linkSymbols
            ? resolveSymbolLink(target, links, contextOwner)
            : undefined;
          if (hit && !isSelf(hit.href)) {
            spans.push({
              code: isCode,
              external: hit.external,
              href: hit.href,
              kind: "link",
              mention: true,
              text: display,
              title: hit.title,
            });
          } else {
            spans.push(
              isCode
                ? { kind: "code", text: display }
                : { kind: "text", text: display },
            );
          }
        }
      } else {
        spans.push({ kind: "text", text: token });
      }
    } else if (token.startsWith("{@code") || token.startsWith("{@literal")) {
      const inner = /^\{@(?:code|literal)\s+([^}]+)\}$/.exec(token)?.[1] ?? "";
      spans.push({ kind: "code", text: inner.trim() });
    } else if (token.startsWith("[")) {
      const linkMatch = /^\[(`?)([^\]`]+)\1\]\(([^)\s]+)\)$/.exec(token);
      if (linkMatch) {
        const [, backtick, label, href] = linkMatch;
        spans.push({
          code: Boolean(backtick),
          external: /^https?:\/\//i.test(href),
          href,
          kind: "link",
          text: label,
        });
      } else {
        spans.push({ kind: "text", text: token });
      }
    } else if (token.startsWith("`")) {
      const inner = token.slice(1, -1);
      const hit = linkSymbols
        ? resolveSymbolLink(inner.trim(), links, contextOwner)
        : undefined;
      if (hit && !isSelf(hit.href)) {
        spans.push({
          code: true,
          external: hit.external,
          href: hit.href,
          kind: "link",
          mention: true,
          text: inner,
          title: hit.title,
        });
      } else {
        spans.push({ kind: "code", text: inner });
      }
    } else if (token.startsWith("**")) {
      spans.push({ kind: "strong", text: token.slice(2, -2) });
    } else if (token.startsWith("*")) {
      spans.push({ kind: "emphasis", text: token.slice(1, -1) });
    } else {
      spans.push({ kind: "text", text: token });
    }

    cursor = idx + token.length;
  }

  if (cursor < text.length) {
    spans.push({ kind: "text", text: text.slice(cursor) });
  }
  return spans;
}

/**
 * Return the first prose paragraph preserving inline Markdown (code spans,
 * emphasis, `{@link}`) while dropping trailing colons that introduce omitted lists.
 */
export function firstParagraphMarkdown(markdown: string): string {
  const firstPara =
    parseApiProse(markdown).find((b) => b.kind === "p")?.text ?? "";
  return firstPara.replace(/:\s*$/, "").trim();
}

export interface OEmbedPreviewConfig {
  attrs: Record<string, string>;
  preset: "default" | "shorts" | "spotify" | "square-ish" | "vimeo";
}

const ALLOWED_OEMBED_ATTRS = new Set([
  "allowfullscreen",
  "frameborder",
  "height",
  "title",
  "url",
  "width",
]);

/**
 * Safely parse a single `<o-embed ...></o-embed>` HTML example into allowlisted
 * attributes and a zero-CLS responsive container preset. Returns `undefined`
 * for unsafe, incomplete, or non-`<o-embed>` snippets.
 */
export function extractOEmbedPreview(
  html: string,
): OEmbedPreviewConfig | undefined {
  if (/<!--\s*no-preview\s*-->/i.test(html)) return undefined;
  if (/<script\b|\bon[a-z]+\s*=|javascript:/i.test(html)) return undefined;
  const match = /^\s*<o-embed\b([^>]*)>\s*<\/o-embed>\s*$/i.exec(html);
  if (!match) return undefined;
  const rawAttrs = match[1] ?? "";
  const attrs: Record<string, string> = {};
  for (const attr of rawAttrs.matchAll(
    /([a-zA-Z][-a-zA-Z0-9]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g,
  )) {
    const key = (attr[1] ?? "").toLowerCase();
    if (!ALLOWED_OEMBED_ATTRS.has(key)) continue;
    attrs[key] = attr[2] ?? attr[3] ?? "";
  }
  const url = attrs.url?.trim();
  if (!url) return undefined;
  const lower = url.toLowerCase();
  const preset: OEmbedPreviewConfig["preset"] = lower.includes(
    "youtube.com/shorts/",
  )
    ? "shorts"
    : lower.includes("spotify")
      ? "spotify"
      : lower.includes("vimeo")
        ? "vimeo"
        : lower.includes("loom") ||
            lower.includes("wistia") ||
            lower.includes("edpuzzle")
          ? "square-ish"
          : "default";
  return { attrs, preset };
}

/**
 * Produce a clean single-line plain summary suitable for meta descriptions and
 * compact index rows (strips `{@link}`, Markdown links, and backticks).
 */
export function firstSentencePlain(markdown: string): string {
  const firstPara =
    parseApiProse(markdown).find((b) => b.kind === "p")?.text ?? "";
  return firstPara
    .replace(
      /\{@link(?:plain|code)?\s+([^}\s|]+)(?:(?:\s*\|\s*|\s+)([^}]+))?\}/g,
      (_, target: string, label?: string) => (label ?? target).trim(),
    )
    .replace(/\{@(?:code|literal)\s+([^}]+)\}/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replaceAll("`", "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/\s+/g, " ")
    .replace(/:\s*$/, "")
    .trim();
}
