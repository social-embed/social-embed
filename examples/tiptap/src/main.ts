import "@social-embed/wc";
import { Editor } from "@tiptap/core";
import { NodeSelection } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import { createOEmbedNode, type EmbedState } from "./oembed-node";
import "./style.css";

const editorEl = document.getElementById("editor");
const htmlOutEl = document.getElementById("html-out");
const statePillEl = document.getElementById("state-pill");
const statusEl = document.getElementById("embed-status");
const moveUpBtnEl = document.getElementById(
  "move-up",
) as HTMLButtonElement | null;
const moveDownBtnEl = document.getElementById(
  "move-down",
) as HTMLButtonElement | null;
const lockBtnEl = document.getElementById(
  "lock-embed",
) as HTMLButtonElement | null;
if (!editorEl || !htmlOutEl) {
  throw new Error("Missing editor or output container");
}

const initialContent = `<p>First paragraph — drag the embed above or below this text.</p><o-embed url="https://vimeo.com/76979871"></o-embed><p>Second paragraph — drop target below the embed.</p>`;
let lastAnnouncement = "";

function getSelectedEmbedBounds(instance: Editor): {
  canMoveDown: boolean;
  canMoveUp: boolean;
  pos: number;
} | null {
  const { selection, doc } = instance.state;
  if (
    !(selection instanceof NodeSelection) ||
    selection.node.type.name !== "oEmbed"
  ) {
    return null;
  }
  const idx = doc.resolve(selection.from).index(0);
  return {
    canMoveDown: idx < doc.childCount - 1,
    canMoveUp: idx > 0,
    pos: selection.from,
  };
}

function syncMoveButtons(instance: Editor) {
  const bounds = getSelectedEmbedBounds(instance);
  moveUpBtnEl?.setAttribute("aria-disabled", String(!bounds?.canMoveUp));
  moveDownBtnEl?.setAttribute("aria-disabled", String(!bounds?.canMoveDown));
}

function moveSelectedEmbed(direction: -1 | 1) {
  const bounds = getSelectedEmbedBounds(editor);
  if (!bounds) return;
  if (direction === -1 && !bounds.canMoveUp) return;
  if (direction === 1 && !bounds.canMoveDown) return;

  const { doc } = editor.state;
  const node = doc.nodeAt(bounds.pos);
  if (!node) return;
  const idx = doc.resolve(bounds.pos).index(0);
  const targetIdx = idx + direction;
  let targetPos = 0;
  for (let i = 0; i < targetIdx; i += 1) {
    targetPos += doc.child(i).nodeSize;
  }
  const targetNode = doc.child(targetIdx);
  const insertPos =
    direction === 1 ? targetPos + targetNode.nodeSize : targetPos;

  let tr = editor.state.tr.delete(bounds.pos, bounds.pos + node.nodeSize);
  const mapped = tr.mapping.map(insertPos);
  tr = tr.insert(mapped, node);
  tr = tr.setSelection(NodeSelection.create(tr.doc, mapped));
  editor.view.dispatch(tr);
  editor.view.focus();
  syncMoveButtons(editor);
  setEmbedUiState(
    "selected",
    direction === -1 ? "Embed moved up." : "Embed moved down.",
  );
}

function setEmbedUiState(state: EmbedState, message?: string) {
  if (statePillEl) {
    statePillEl.dataset.state = state;
    statePillEl.textContent =
      state === "interactive"
        ? "Interactive — click outside, Esc, or Lock"
        : state === "selected"
          ? "Selected — drag or click again"
          : "Idle";
  }
  if (lockBtnEl) {
    lockBtnEl.setAttribute("aria-disabled", String(state !== "interactive"));
  }
  if (message && statusEl) {
    const next = message === lastAnnouncement ? `${message}\u00A0` : message;
    lastAnnouncement = next;
    statusEl.textContent = next;
  }
}

function createEditor(content: string): Editor {
  return new Editor({
    content,
    element: editorEl!,
    extensions: [
      StarterKit.configure({
        dropcursor: { color: "var(--accent)", width: 3 },
        trailingNode: false,
      }),
      createOEmbedNode({ onStateChange: setEmbedUiState }),
    ],
    onSelectionUpdate({ editor: instance }) {
      syncMoveButtons(instance);
    },
    onUpdate({ editor: instance }) {
      htmlOutEl!.textContent = instance.getHTML();
      syncMoveButtons(instance);
    },
  });
}

let editor = createEditor(initialContent);
htmlOutEl.textContent = editor.getHTML();
syncMoveButtons(editor);

function remountEditor() {
  const serialized = editor.getHTML();
  editor.destroy();
  editor = createEditor(serialized);
  window.__tiptapEditor = editor;
  htmlOutEl!.textContent = editor.getHTML();
  syncMoveButtons(editor);
  setEmbedUiState("idle");
}

moveUpBtnEl?.addEventListener("click", () => {
  moveSelectedEmbed(-1);
});

moveDownBtnEl?.addEventListener("click", () => {
  moveSelectedEmbed(1);
});

editorEl.addEventListener(
  "keydown",
  (event: KeyboardEvent) => {
    if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        moveSelectedEmbed(-1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        moveSelectedEmbed(1);
      }
    }
  },
  true,
);

// Use aria-disabled (not disabled) so clicking Lock embed from inside a
// cross-origin iframe still fires after the capture-phase outside pointerdown.
lockBtnEl?.addEventListener("click", () => {
  for (const node of editorEl.querySelectorAll<HTMLElement>(
    '.oembed-node-view[data-interactive="true"]',
  )) {
    node.dispatchEvent(new CustomEvent("oembed-request-lock"));
  }
  editor.view.focus();
});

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
  "https://www.loom.com/share/6670e3eba3c84dc09ada8306c7138075",
  "https://support.wistia.com/medias/26sk4lmiix",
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
  remountEditor();
});

declare global {
  interface Window {
    __tiptapEditor?: Editor;
    __reloadTipTapFromHtml?: () => string;
  }
}

window.__tiptapEditor = editor;
window.__reloadTipTapFromHtml = () => {
  remountEditor();
  return editor.getHTML();
};
