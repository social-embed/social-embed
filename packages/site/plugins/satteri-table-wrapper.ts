import { defineHastPlugin } from "satteri";

/**
 * Sätteri hast plugin: wrap each Markdown `<table>` in a focusable horizontal
 * scroll container (`<div class="table-scroll" tabindex="0">`).
 *
 * Keeps `<table>` at its native `display: table` (preserving full-width layout
 * and Safari/VoiceOver table semantics) while preventing wide tables from
 * causing page-level horizontal overflow on narrow viewports.
 */
export function satteriTableWrapper() {
  return defineHastPlugin({
    element: {
      filter: ["table"],
      visit(node, ctx) {
        const parent = ctx.parent(node);
        if (
          parent?.type === "element" &&
          parent.tagName === "div" &&
          Array.isArray(parent.properties?.className) &&
          parent.properties.className.includes("table-scroll")
        ) {
          return;
        }
        ctx.wrapNode(node, {
          children: [],
          properties: {
            ariaLabel: "Scrollable table",
            className: ["table-scroll"],
            role: "region",
            tabIndex: 0,
          },
          tagName: "div",
          type: "element",
        });
      },
    },
    name: "table-wrapper",
  });
}
