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

        const preNode = {
          children: [{ type: "text", value: ctx.textContent(code) }],
          properties: { className: ["mermaid"] },
          tagName: "pre",
          type: "element",
        } as HastNode;

        const iconNode = {
          children: [
            {
              children: [],
              properties: {
                d: "M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5",
              },
              tagName: "path",
              type: "element",
            },
          ],
          properties: {
            "aria-hidden": "true",
            fill: "none",
            height: "14",
            stroke: "currentColor",
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            "stroke-width": "1.75",
            viewBox: "0 0 20 20",
            width: "14",
          },
          tagName: "svg",
          type: "element",
        } as HastNode;

        const toolbarNode = {
          children: [
            {
              children: [
                iconNode,
                {
                  children: [{ type: "text", value: "Full view" }],
                  properties: {},
                  tagName: "span",
                  type: "element",
                },
              ],
              properties: {
                "aria-haspopup": "dialog",
                "aria-label": "Full view",
                className: ["mermaid-open-btn"],
                disabled: true,
                type: "button",
              },
              tagName: "button",
              type: "element",
            },
          ],
          properties: {
            className: ["mermaid-toolbar"],
            "data-pagefind-ignore": "all",
          },
          tagName: "div",
          type: "element",
        } as HastNode;

        ctx.replaceNode(node, {
          children: [preNode, toolbarNode],
          properties: { className: ["mermaid-figure"] },
          tagName: "figure",
          type: "element",
        } as HastNode);
      },
    },
    name: "mermaid-code-blocks",
  });
}
