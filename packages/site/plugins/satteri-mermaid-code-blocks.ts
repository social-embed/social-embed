import { defineHastPlugin, type HastNode } from "satteri";

/**
 * Sätteri hast plugin: turn fenced ```mermaid blocks into `<pre class="mermaid">`
 * before `astro-expressive-code` runs so Expressive Code leaves them untouched
 * and the client Mermaid renderer can render and re-theme them.
 */
export function satteriMermaidCodeBlocks() {
  return defineHastPlugin({
    element: {
      filter: ["pre"],
      visit(node, ctx) {
        const code = node.children.find(
          (child) => child.type === "element" && child.tagName === "code",
        );
        if (code?.type !== "element") return;

        const dataLang = (code.data as { lang?: string } | undefined)?.lang;
        const classNames = Array.isArray(code.properties?.className)
          ? code.properties.className
          : [];
        if (
          dataLang !== "mermaid" &&
          !classNames.includes("language-mermaid")
        ) {
          return;
        }

        ctx.replaceNode(node, {
          children: [{ type: "text", value: ctx.textContent(code) }],
          properties: { className: ["mermaid"] },
          tagName: "pre",
          type: "element",
        } as HastNode);
      },
    },
    name: "mermaid-code-blocks",
  });
}
