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
 * Custom Quill BlockEmbed blot for `<o-embed url="...">`.
 * Declaring `html()` keeps `quill.getSemanticHTML()` free of shadow iframe
 * markup and editor attributes.
 */
export class OEmbedBlot extends BlockEmbed {
  static blotName = "oembed";
  static tagName = "o-embed";

  static override create(url: unknown): HTMLElement {
    const node = super.create(url);
    node.setAttribute("contenteditable", "false");
    if (typeof url === "string" && url.trim()) {
      node.setAttribute("url", url.trim());
    }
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
