import { getProviderFromUrl } from "@social-embed/lib";
import "@social-embed/wc";
import Quill from "quill";
import "quill/dist/quill.snow.css";
import "./oembed-blot";
import "./style.css";

const hostEl = document.getElementById("editor-host");
const htmlOutEl = document.getElementById("html-out");
if (!hostEl || !htmlOutEl) {
  throw new Error("Missing editor host or output container");
}

const Delta = Quill.import("delta");

function mountQuill(initialHtml: string): Quill {
  hostEl!.innerHTML = '<div id="editor"></div>';
  const container = hostEl!.querySelector("#editor") as HTMLElement;

  const instance = new Quill(container, {
    modules: {
      toolbar: [["bold", "italic", "link"], ["clean"]],
    },
    placeholder: "Paste a media URL or type here...",
    theme: "snow",
  });

  // Match pasted <o-embed url="..."> HTML elements during clipboard conversion.
  instance.clipboard.addMatcher("O-EMBED", (node) => {
    const url =
      node instanceof Element ? (node.getAttribute("url")?.trim() ?? "") : "";
    if (!url) return new Delta();
    return new Delta().insert({ oembed: url });
  });

  // Quill's clipboard skips addMatcher() on plain-text-only pastes (clipboard.ts),
  // so intercept bare media URLs in the capture phase before Quill handles paste.
  instance.root.addEventListener(
    "paste",
    (event: ClipboardEvent) => {
      const html = event.clipboardData?.getData("text/html") ?? "";
      const text = event.clipboardData?.getData("text/plain")?.trim() ?? "";
      if (html || !text || /\s/.test(text) || !getProviderFromUrl(text)) return;

      event.preventDefault();
      event.stopPropagation();

      const range = instance.getSelection(true) ?? {
        index: Math.max(0, instance.getLength() - 1),
        length: 0,
      };
      if (range.length > 0) {
        instance.deleteText(range.index, range.length, "user");
      }
      instance.insertEmbed(range.index, "oembed", text, "user");
      instance.setSelection(range.index + 1, 0, "silent");
    },
    true,
  );

  const delta = instance.clipboard.convert({ html: initialHtml });
  const lastOp = delta.ops[delta.ops.length - 1];
  // Keep a trailing empty line after a final BlockEmbed so the caret can sit
  // after the embed for arrow navigation, pasting, and Backspace deletion.
  if (lastOp && typeof lastOp.insert !== "string") {
    delta.insert("\n");
  }
  instance.setContents(delta, "silent");
  instance.history.clear();

  const syncSelectedEmbed = (range: { index: number } | null) => {
    for (const el of instance.root.querySelectorAll(
      'o-embed[data-selected="true"]',
    )) {
      el.removeAttribute("data-selected");
    }
    if (!range) return;
    const [line] = instance.getLine(range.index);
    if (
      line?.domNode instanceof Element &&
      line.domNode.tagName === "O-EMBED"
    ) {
      line.domNode.setAttribute("data-selected", "true");
    }
  };
  instance.on("selection-change", syncSelectedEmbed);

  const updateReadout = () => {
    htmlOutEl!.textContent = instance.getSemanticHTML();
  };
  instance.on("text-change", updateReadout);
  updateReadout();

  return instance;
}

const initialHtml = `<p>Paste a media URL below or click a sample button.</p><o-embed url="https://vimeo.com/76979871"></o-embed><p></p>`;
let quill = mountQuill(initialHtml);

function insertUrl(url: string) {
  const index = Math.max(0, quill.getLength() - 1);
  quill.insertEmbed(index, "oembed", url, "user");
  quill.setSelection(index + 1, 0, "silent");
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
  const serialized = quill.getSemanticHTML();
  quill = mountQuill(serialized);
  window.__quill = quill;
});

declare global {
  interface Window {
    __quill?: Quill;
    __reloadQuillFromHtml?: () => string;
  }
}

window.__quill = quill;
window.__reloadQuillFromHtml = () => {
  const serialized = quill.getSemanticHTML();
  quill = mountQuill(serialized);
  window.__quill = quill;
  return serialized;
};
