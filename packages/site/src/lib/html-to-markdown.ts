import { fromHtml } from "hast-util-from-html";
import { toMdast } from "hast-util-to-mdast";
import { gfmToMarkdown } from "mdast-util-gfm";
import { toMarkdown } from "mdast-util-to-markdown";

type HastNode = {
  children?: HastNode[];
  properties?: Record<string, unknown>;
  tagName?: string;
  type: string;
  value?: string;
};

function classList(node: HastNode): string[] {
  const cls = node.properties?.className;
  if (Array.isArray(cls)) return cls.map(String);
  if (typeof cls === "string") return cls.split(/\s+/);
  return [];
}

function textOf(node: HastNode): string {
  if (node.type === "text") return node.value ?? "";
  return (node.children ?? []).map(textOf).join("");
}

function findFirst(
  node: HastNode,
  predicate: (el: HastNode) => boolean,
): HastNode | undefined {
  if (node.type === "element" && predicate(node)) return node;
  for (const child of node.children ?? []) {
    const found = findFirst(child, predicate);
    if (found) return found;
  }
  return undefined;
}

function findAll(
  node: HastNode,
  predicate: (el: HastNode) => boolean,
  out: HastNode[] = [],
): HastNode[] {
  if (node.type === "element" && predicate(node)) out.push(node);
  for (const child of node.children ?? []) {
    findAll(child, predicate, out);
  }
  return out;
}

function codeBlock(lang: string, code: string): HastNode {
  return {
    children: [
      {
        children: [{ type: "text", value: code }],
        properties: lang ? { className: [`language-${lang}`] } : {},
        tagName: "code",
        type: "element",
      },
    ],
    properties: {},
    tagName: "pre",
    type: "element",
  };
}

function stripMermaidApiLinks(source: string): string {
  return source.replace(
    /<a\b[^>]*class=["']api-mention["'][^>]*>(<code>[^<]*<\/code>)<\/a>/gi,
    "$1",
  );
}

function normalizeNode(node: HastNode): HastNode | HastNode[] | null {
  if (node.type === "comment") return null;
  if (node.type !== "element") return node;
  const tag = node.tagName ?? "";
  const classes = classList(node);

  // Strip scripts, styles, noscript, anchor icons, copy buttons, sr-only labels, and ignored chrome.
  if (
    tag === "script" ||
    tag === "style" ||
    tag === "noscript" ||
    tag === "svg" ||
    tag === "button" ||
    node.properties?.dataPagefindIgnore === "all" ||
    classes.includes("anchor-link") ||
    classes.includes("anchor-icon") ||
    classes.includes("api-mark") ||
    classes.includes("api-leg-m") ||
    classes.includes("copy") ||
    classes.includes("sr-only") ||
    classes.includes("mermaid-toolbar")
  ) {
    return null;
  }

  // Expressive Code block: reconstruct newlines across .ec-line divs.
  if (classes.includes("expressive-code")) {
    const pre = findFirst(node, (el) => el.tagName === "pre");
    const lang =
      typeof pre?.properties?.dataLanguage === "string"
        ? pre.properties.dataLanguage
        : "";
    const ecLines = pre
      ? findAll(pre, (el) => classList(el).includes("ec-line"))
      : [];
    const text =
      ecLines.length > 0
        ? ecLines.map((line) => textOf(line)).join("\n")
        : pre
          ? textOf(pre)
          : "";
    return codeBlock(lang, text.replace(/\n$/, ""));
  }

  // Mermaid figure: preserve fenced mermaid source without toolbar chrome.
  if (classes.includes("mermaid-figure")) {
    const pre = findFirst(
      node,
      (el) => el.tagName === "pre" && classList(el).includes("mermaid"),
    );
    if (pre) {
      return codeBlock("mermaid", stripMermaidApiLinks(textOf(pre).trim()));
    }
  }

  // Bare pre.mermaid outside figure.
  if (tag === "pre" && classes.includes("mermaid")) {
    return codeBlock("mermaid", stripMermaidApiLinks(textOf(node).trim()));
  }

  // Tabs panel: emit label heading/bold before each panel's children.
  if (node.properties && "dataTabPanel" in node.properties) {
    const label = (
      typeof node.properties.dataTabLabel === "string"
        ? node.properties.dataTabLabel
        : ""
    ).trim();
    const children = normalizeChildren(node.children ?? []);
    if (label) {
      return [
        {
          children: [
            {
              children: [{ type: "text", value: label }],
              properties: {},
              tagName: "strong",
              type: "element",
            },
          ],
          properties: {},
          tagName: "p",
          type: "element",
        },
        ...children,
      ];
    }
    return children;
  }

  // Aside callout: convert to clean blockquote with bold title.
  if (tag === "aside" && classes.includes("aside")) {
    const titleEl = findFirst(node, (el) =>
      classList(el).includes("aside-title"),
    );
    const bodyEl = findFirst(node, (el) =>
      classList(el).includes("aside-content"),
    );
    const titleText = titleEl ? textOf(titleEl).trim() : "";
    const bodyChildren = bodyEl
      ? normalizeChildren(bodyEl.children ?? [])
      : normalizeChildren(node.children ?? []);
    const headerNodes: HastNode[] = titleText
      ? [
          {
            children: [
              {
                children: [{ type: "text", value: titleText }],
                properties: {},
                tagName: "strong",
                type: "element",
              },
            ],
            properties: {},
            tagName: "p",
            type: "element",
          },
        ]
      : [];
    return {
      children: [...headerNodes, ...bodyChildren],
      properties: {},
      tagName: "blockquote",
      type: "element",
    };
  }

  // Drop empty live <o-embed> previews; keep non-empty fallback content if any.
  if (tag === "o-embed") {
    const fallback = normalizeChildren(node.children ?? []);
    return fallback.length > 0 ? fallback : null;
  }

  return {
    ...node,
    children: normalizeChildren(node.children ?? []),
  };
}

function normalizeChildren(children: HastNode[]): HastNode[] {
  const out: HastNode[] = [];
  for (const child of children) {
    const res = normalizeNode(child);
    if (!res) continue;
    if (Array.isArray(res)) out.push(...res);
    else out.push(res);
  }
  return out;
}

export interface RenderedMarkdownPage {
  body: string;
  description?: string;
  title: string;
  url: string;
}

export function extractContentMarkdown(html: string): string {
  const tree = fromHtml(html) as unknown as HastNode;
  const article =
    findFirst(tree, (el) => el.tagName === "article") ??
    findFirst(tree, (el) => el.tagName === "main") ??
    tree;
  const normalizedChildren = normalizeChildren(article.children ?? []);
  const firstChild = normalizedChildren[0];
  const bodyChildren =
    firstChild?.type === "element" && firstChild.tagName === "h1"
      ? normalizedChildren.slice(1)
      : normalizedChildren;
  const normalized: HastNode = {
    children: bodyChildren,
    type: "root",
  };
  const mdast = toMdast(normalized as never);
  return toMarkdown(mdast, {
    bullet: "-",
    extensions: [gfmToMarkdown()],
    fence: "`",
    fences: true,
  })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function extractHtmlTitle(html: string): string {
  const match = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return (match?.[1] ?? "social-embed")
    .replace(/\s*\|\s*social-embed\s*$/, "")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .trim();
}

export function extractHtmlDescription(html: string): string | undefined {
  const match =
    /<meta\s+[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i.exec(
      html,
    );
  const value = match?.[1]?.trim();
  return value || undefined;
}

export function markdownDocument(page: RenderedMarkdownPage): string {
  const parts: string[] = [`# ${page.title}`, "", `Source: ${page.url}`];
  if (page.description) {
    parts.push("", `> ${page.description}`);
  }
  if (page.body) {
    parts.push("", page.body);
  }
  return `${parts.join("\n")}\n`;
}
