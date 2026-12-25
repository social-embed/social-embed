import {
  DecoratorNode,
  type DOMConversionMap,
  type DOMConversionOutput,
  type DOMExportOutput,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from "lexical";

export type SerializedOEmbedNode = Spread<
  {
    url: string;
  },
  SerializedLexicalNode
>;

function convertOEmbedElement(
  domNode: HTMLElement,
): DOMConversionOutput | null {
  const url = domNode.getAttribute("url")?.trim();
  if (!url) return null;
  return { node: $createOEmbedNode(url) };
}

/**
 * Vanilla Lexical block DecoratorNode for `<o-embed activation="click" url="...">`.
 * Returning `null` from `decorate()` keeps the example framework-free while
 * LexicalMutations treats DecoratorNode subtrees (including Shadow DOM) as
 * unmanaged.
 */
export class OEmbedNode extends DecoratorNode<null> {
  __url: string;

  static override getType(): string {
    return "oembed";
  }

  static override clone(node: OEmbedNode): OEmbedNode {
    return new OEmbedNode(node.__url, node.__key);
  }

  static override importJSON(serializedNode: SerializedOEmbedNode): OEmbedNode {
    return $createOEmbedNode(serializedNode.url);
  }

  static override importDOM(): DOMConversionMap | null {
    return {
      "o-embed": () => ({
        conversion: convertOEmbedElement,
        priority: 1,
      }),
    };
  }

  constructor(url: string, key?: NodeKey) {
    super(key);
    this.__url = url;
  }

  override exportJSON(): SerializedOEmbedNode {
    return {
      ...super.exportJSON(),
      url: this.__url,
    };
  }

  override exportDOM(): DOMExportOutput {
    const element = document.createElement("o-embed");
    element.setAttribute("url", this.__url);
    return { element };
  }

  override createDOM(): HTMLElement {
    const embed = document.createElement("o-embed");
    embed.setAttribute("url", this.__url);
    embed.setAttribute("activation", "click");
    embed.draggable = true;
    embed.tabIndex = -1;
    return embed;
  }

  override updateDOM(): boolean {
    return false;
  }

  // DecoratorNode defaults to inline=true; override to false for block embeds.
  override isInline(): boolean {
    return false;
  }

  override isKeyboardSelectable(): boolean {
    return true;
  }

  override decorate(): null {
    return null;
  }

  getUrl(): string {
    return this.__url;
  }
}

export function $createOEmbedNode(url: string): OEmbedNode {
  return new OEmbedNode(url);
}

export function $isOEmbedNode(
  node: LexicalNode | null | undefined,
): node is OEmbedNode {
  return node instanceof OEmbedNode;
}
