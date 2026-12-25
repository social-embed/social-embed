import { getProviderFromUrl } from "@social-embed/lib";
import { Node, mergeAttributes } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";

export const OEmbedNode = Node.create({
  atom: true,
  draggable: true,
  group: "block",
  name: "oEmbed",
  selectable: true,

  addAttributes() {
    return {
      url: { default: null },
    };
  },

  addNodeView() {
    return ({ node }) => {
      const wrapper = document.createElement("div");
      wrapper.className = "oembed-node-view";
      wrapper.contentEditable = "false";

      const embed = document.createElement("o-embed");
      if (node.attrs.url) {
        embed.setAttribute("url", String(node.attrs.url));
      }
      wrapper.append(embed);

      return {
        dom: wrapper,
        // Keep selection mutations visible so the caret cannot trap inside
        // contentEditable="false" DOM (see TipTap NodeView.ts).
        ignoreMutation: (mutation) => mutation.type !== "selection",
      };
    };
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          handlePaste(view, event) {
            const text = event.clipboardData?.getData("text/plain")?.trim();
            if (!text || /\s/.test(text) || !getProviderFromUrl(text)) {
              return false;
            }
            const nodeType = view.state.schema.nodes.oEmbed;
            if (!nodeType) return false;
            const node = nodeType.create({ url: text });
            view.dispatch(view.state.tr.replaceSelectionWith(node));
            return true;
          },
        },
      }),
    ];
  },

  parseHTML() {
    return [{ tag: "o-embed[url]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["o-embed", mergeAttributes(HTMLAttributes)];
  },
});
