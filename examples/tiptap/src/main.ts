import "@social-embed/wc";
import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { OEmbedNode } from "./oembed-node";
import "./style.css";

const editorEl = document.getElementById("editor");
const htmlOutEl = document.getElementById("html-out");
if (!editorEl || !htmlOutEl) {
  throw new Error("Missing editor or output container");
}

const initialContent = `<p>Paste a media URL below or click a sample button.</p><o-embed url="https://vimeo.com/76979871"></o-embed><p></p>`;

function createEditor(content: string): Editor {
  return new Editor({
    content,
    element: editorEl!,
    extensions: [StarterKit, OEmbedNode],
    onUpdate({ editor: instance }) {
      htmlOutEl!.textContent = instance.getHTML();
    },
  });
}

let editor = createEditor(initialContent);
htmlOutEl.textContent = editor.getHTML();

function insertUrl(url: string) {
  editor
    .chain()
    .focus("end")
    .insertContent([{ attrs: { url }, type: "oEmbed" }, { type: "paragraph" }])
    .run();
}

document.getElementById("insert-yt")?.addEventListener("click", () => {
  insertUrl("https://youtu.be/Bd8_vO5zrjo");
});

document.getElementById("insert-vm")?.addEventListener("click", () => {
  insertUrl("https://vimeo.com/76979871");
});

document.getElementById("reload-html")?.addEventListener("click", () => {
  const serialized = editor.getHTML();
  editor.destroy();
  editor = createEditor(serialized);
  htmlOutEl.textContent = editor.getHTML();
});

declare global {
  interface Window {
    __tiptapEditor?: Editor;
    __reloadTipTapFromHtml?: () => string;
  }
}

window.__tiptapEditor = editor;
window.__reloadTipTapFromHtml = () => {
  const serialized = editor.getHTML();
  editor.destroy();
  editor = createEditor(serialized);
  window.__tiptapEditor = editor;
  htmlOutEl.textContent = editor.getHTML();
  return serialized;
};
