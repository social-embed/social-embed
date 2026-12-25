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
