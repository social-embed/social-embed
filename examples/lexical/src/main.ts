import { createEmptyHistoryState, registerHistory } from "@lexical/history";
import { $generateHtmlFromNodes, $generateNodesFromDOM } from "@lexical/html";
import { registerRichText } from "@lexical/rich-text";
import { mergeRegister } from "@lexical/utils";
import { getProviderFromUrl } from "@social-embed/lib";
import "@social-embed/wc";
import {
  $createNodeSelection,
  $createParagraphNode,
  $getRoot,
  $getSelection,
  $insertNodes,
  $isNodeSelection,
  $isParagraphNode,
  $setSelection,
  COMMAND_PRIORITY_HIGH,
  createEditor,
  PASTE_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
  type LexicalEditor,
} from "lexical";
import { $createOEmbedNode, $isOEmbedNode, OEmbedNode } from "./oembed-node";
import "./style.css";

const editorEl = document.getElementById("editor");
const htmlOutEl = document.getElementById("html-out");
if (!editorEl || !htmlOutEl) {
  throw new Error("Missing editor or output container");
}

function serializeHtml(instance: LexicalEditor): string {
  return instance
    .getEditorState()
    .read(() => $generateHtmlFromNodes(instance, null), { editor: instance });
}

function loadHtml(instance: LexicalEditor, html: string) {
  instance.update(
    () => {
      const parser = new DOMParser();
      const dom = parser.parseFromString(html, "text/html");
      const nodes = $generateNodesFromDOM(instance, dom);
      const root = $getRoot();
      root.clear();
      if (nodes.length > 0) {
        root.append(...nodes);
      } else {
        root.append($createParagraphNode());
      }
    },
    { discrete: true },
  );
}

function mountLexical(initialHtml: string): {
  cleanup: () => void;
  editor: LexicalEditor;
} {
  const instance = createEditor({
    namespace: "social-embed-lexical",
    nodes: [OEmbedNode],
    onError: (err) => {
      throw err;
    },
  });
  instance.setRootElement(editorEl);

  const unregister = mergeRegister(
    registerRichText(instance),
    registerHistory(instance, createEmptyHistoryState(), 300),
    instance.registerCommand(
      PASTE_COMMAND,
      (event: ClipboardEvent | InputEvent | KeyboardEvent) => {
        if (!(event instanceof ClipboardEvent)) return false;
        const text = event.clipboardData?.getData("text/plain")?.trim() ?? "";
        if (!text || /\s/.test(text) || !getProviderFromUrl(text)) return false;

        event.preventDefault();
        instance.update(() => {
          $insertNodes([$createOEmbedNode(text), $createParagraphNode()]);
        });
        return true;
      },
      COMMAND_PRIORITY_HIGH,
    ),
    instance.registerUpdateListener(({ editorState }) => {
      htmlOutEl!.textContent = serializeHtml(instance);
      for (const el of editorEl!.querySelectorAll(
        'o-embed[data-selected="true"]',
      )) {
        el.removeAttribute("data-selected");
      }
      editorState.read(() => {
        const selection = $getSelection();
        if (!$isNodeSelection(selection)) return;
        for (const node of selection.getNodes()) {
          if (!$isOEmbedNode(node)) continue;
          const dom = instance.getElementByKey(node.getKey());
          dom?.setAttribute("data-selected", "true");
        }
      });
    }),
  );

  loadHtml(instance, initialHtml);
  htmlOutEl!.textContent = serializeHtml(instance);

  return {
    cleanup: () => {
      unregister();
      instance.setRootElement(null);
    },
    editor: instance,
  };
}

const initialHtml = `<p>Paste a media URL below or click a sample button.</p><o-embed url="https://vimeo.com/76979871"></o-embed><p></p>`;
let current = mountLexical(initialHtml);

function insertUrl(url: string) {
  current.editor.update(() => {
    const root = $getRoot();
    root.append($createOEmbedNode(url), $createParagraphNode());
  });
}

const SAMPLE_URLS = [
  "https://vimeo.com/76979871",
  "https://vimeo.com/134668506",
  "https://youtu.be/Bd8_vO5zrjo",
  "https://www.youtube.com/watch?v=S9HdPi9Ikhk",
  "https://open.spotify.com/track/7Ca8EuTCyU3pjJR4TNOXqs",
  "https://www.dailymotion.com/video/x8wipy8",
  "https://www.loom.com/share/6670e3eba3c84dc09ada8306c7138075",
  "https://support.wistia.com/medias/26sk4lmiix",
  "https://edpuzzle.com/media/614e043c70f76141bae09d68",
] as const;

let lastRandomUrl: string | undefined;
function pickRandomUrl(exclude?: string): string {
  const candidates = SAMPLE_URLS.filter((url) => url !== exclude);
  return (
    candidates[Math.floor(Math.random() * candidates.length)] ?? SAMPLE_URLS[0]
  );
}

document.getElementById("insert-yt")?.addEventListener("click", () => {
  insertUrl("https://youtu.be/Bd8_vO5zrjo");
});

document.getElementById("insert-vm")?.addEventListener("click", () => {
  insertUrl("https://vimeo.com/76979871");
});

document.getElementById("insert-random")?.addEventListener("click", () => {
  lastRandomUrl = pickRandomUrl(lastRandomUrl);
  insertUrl(lastRandomUrl);
});

document.getElementById("reload-html")?.addEventListener("click", () => {
  const serialized = serializeHtml(current.editor);
  current.cleanup();
  current = mountLexical(serialized);
  window.__lexicalEditor = current.editor;
});

declare global {
  interface Window {
    __lexicalEditor?: LexicalEditor;
    __lexicalFocusLastParagraph?: () => void;
    __lexicalHtml?: () => string;
    __lexicalIsOEmbedNodeSelected?: () => boolean;
    __lexicalRedo?: () => void;
    __lexicalSelectLastOEmbed?: () => void;
    __lexicalUndo?: () => void;
    __reloadLexicalFromHtml?: () => string;
  }
}

window.__lexicalEditor = current.editor;
window.__lexicalHtml = () => serializeHtml(current.editor);
window.__lexicalUndo = () => {
  current.editor.dispatchCommand(UNDO_COMMAND, undefined);
};
window.__lexicalRedo = () => {
  current.editor.dispatchCommand(REDO_COMMAND, undefined);
};
window.__lexicalFocusLastParagraph = () => {
  current.editor.update(
    () => {
      const last = $getRoot().getLastChild();
      if ($isParagraphNode(last)) {
        last.selectStart();
      }
    },
    { discrete: true },
  );
};
window.__lexicalIsOEmbedNodeSelected = () =>
  current.editor.getEditorState().read(() => {
    const selection = $getSelection();
    if (!$isNodeSelection(selection)) return false;
    return selection.getNodes().some((node) => $isOEmbedNode(node));
  });
window.__lexicalSelectLastOEmbed = () => {
  current.editor.update(
    () => {
      const children = $getRoot().getChildren();
      for (let i = children.length - 1; i >= 0; i -= 1) {
        const node = children[i];
        if ($isOEmbedNode(node)) {
          const selection = $createNodeSelection();
          selection.add(node.getKey());
          $setSelection(selection);
          return;
        }
      }
    },
    { discrete: true },
  );
};
window.__reloadLexicalFromHtml = () => {
  const serialized = serializeHtml(current.editor);
  current.cleanup();
  current = mountLexical(serialized);
  window.__lexicalEditor = current.editor;
  return serialized;
};
