import Quill from "quill";

interface BlockEmbedConstructor {
  new (...args: unknown[]): {
    domNode: HTMLElement;
    html?(): string;
  };
  create(value?: unknown): HTMLElement;
  value(node: HTMLElement): unknown;
}

const BlockEmbed = Quill.import(
  "blots/block/embed",
) as unknown as BlockEmbedConstructor;

function escapeAttr(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

/**
 * Quill BlockEmbed blot rendering `<o-embed activation="click" url="...">` in
 * the editor while serializing clean `<o-embed url="..."></o-embed>` HTML.
 */
export class OEmbedBlot extends BlockEmbed {
  static blotName = "oembed";
  static tagName = "o-embed";

  static override create(url: unknown): HTMLElement {
    const node = super.create(url);
    const trimmed = typeof url === "string" ? url.trim() : "";
    node.setAttribute("contenteditable", "false");
    node.setAttribute("activation", "click");
    node.draggable = true;
    node.tabIndex = -1;
    if (trimmed) node.setAttribute("url", trimmed);
    return node;
  }

  static override value(node: HTMLElement): string {
    return node.getAttribute("url") ?? "";
  }

  override html(): string {
    const url = OEmbedBlot.value(this.domNode);
    return `<o-embed url="${escapeAttr(url)}"></o-embed>`;
  }
}

Quill.register("formats/oembed", OEmbedBlot, true);
