import { getProviderFromUrl } from "@social-embed/lib";
import "@social-embed/wc";
import type { OEmbedElement } from "@social-embed/wc";
import Quill from "quill";
import "quill/dist/quill.snow.css";
import "./oembed-blot";
import "./style.css";

const DRAG_THRESHOLD_PX = 5;
const EMBED_DRAG_MIME = "application/x-social-embed-url";

const hostEl = document.getElementById("editor-host");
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
if (!hostEl || !htmlOutEl) {
  throw new Error("Missing editor host or output container");
}

type EmbedState = "idle" | "selected" | "interactive";
type QuillLineArg = Parameters<Quill["getIndex"]>[0];

let lastAnnouncement = "";

function getProviderLabel(url: string): string {
  return getProviderFromUrl(url)?.name ?? "Media";
}

function hasModifier(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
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

function findEmbed(event: Event, root: HTMLElement): OEmbedElement | null {
  for (const node of event.composedPath()) {
    if (
      node instanceof HTMLElement &&
      root.contains(node) &&
      node.tagName === "O-EMBED"
    ) {
      return node as OEmbedElement;
    }
  }
  return null;
}

const Delta = Quill.import("delta");
let cleanupCurrent: (() => void) | null = null;
let moveQuillSelected: ((direction: -1 | 1) => void) | null = null;

function mountQuill(initialHtml: string): Quill {
  cleanupCurrent?.();

  hostEl!.innerHTML = '<div id="editor"></div>';
  const container = hostEl!.querySelector("#editor") as HTMLElement;
  const dropIndicator = document.createElement("div");
  dropIndicator.className = "drop-indicator";
  dropIndicator.hidden = true;
  hostEl!.append(dropIndicator);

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

  const getBlotIndex = (dom: HTMLElement): number | null => {
    const blot = Quill.find(dom);
    if (!blot || blot instanceof Quill) return null;
    try {
      return instance.getIndex(blot as unknown as QuillLineArg);
    } catch {
      return null;
    }
  };

  const selectTarget = (target: OEmbedElement) => {
    const idx = getBlotIndex(target);
    if (idx === null) return;
    instance.focus();
    instance.setSelection(idx, 1, "user");
  };

  const lockAll = () => {
    for (const embed of instance.root.querySelectorAll<OEmbedElement>(
      "o-embed",
    )) {
      embed.lock();
    }
  };

  const getSelectedTarget = (): OEmbedElement | null => {
    return instance.root.querySelector<OEmbedElement>(
      'o-embed[data-selected="true"]',
    );
  };

  let pointerDownPos: { x: number; y: number } | null = null;
  let pointerTarget: OEmbedElement | null = null;
  let wasSelectedAtPointerDown = false;
  let dragged = false;

  const buildMoveEmbedDelta = (
    fromIndex: number,
    rawToIndex: number,
    url: string,
  ): { adjustedToIndex: number; moveDelta: InstanceType<typeof Delta> } => {
    const adjustedToIndex =
      fromIndex < rawToIndex ? rawToIndex - 1 : rawToIndex;
    const moveDelta =
      fromIndex < rawToIndex
        ? new Delta()
            .retain(fromIndex)
            .delete(1)
            .retain(adjustedToIndex - fromIndex)
            .insert({ oembed: url })
        : new Delta()
            .retain(rawToIndex)
            .insert({ oembed: url })
            .retain(fromIndex - rawToIndex)
            .delete(1);
    return { adjustedToIndex, moveDelta };
  };

  const canConvertPasteHtml = (html: string, text: string): boolean => {
    const trimmed = html
      .replaceAll("<!--StartFragment-->", "")
      .replaceAll("<!--EndFragment-->", "")
      .trim();
    if (!trimmed || trimmed === text) return true;
    const match = /^<([a-z][a-z0-9-]*)(\s[^<>]*)?>([^<>]*)<\/\1>$/i.exec(
      trimmed,
    );
    if (!match) return false;
    const tag = match[1].toLowerCase();
    const attrs = match[2] ?? "";
    const innerText = match[3].trim();
    if (tag === "o-embed" || innerText !== text) return false;
    if (tag === "a") {
      const hrefMatch = /\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
      const href = (hrefMatch?.[1] ?? hrefMatch?.[2] ?? "").trim();
      if (!href || href !== text) return false;
    }
    return true;
  };

  // Quill's clipboard skips addMatcher() on plain-text-only pastes (clipboard.ts),
  // so intercept bare media URLs in the capture phase before Quill handles paste.
  const onPasteCapture = (event: ClipboardEvent) => {
    const html = event.clipboardData?.getData("text/html") ?? "";
    const text = event.clipboardData?.getData("text/plain")?.trim() ?? "";
    if (
      !text ||
      /\s/.test(text) ||
      !getProviderFromUrl(text) ||
      !canConvertPasteHtml(html, text)
    ) {
      return;
    }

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
  };

  const onPointerDownCapture = (event: PointerEvent) => {
    if (event.button !== 0) {
      pointerDownPos = null;
      pointerTarget = null;
      wasSelectedAtPointerDown = false;
      dragged = false;
      return;
    }
    const target = findEmbed(event, instance.root);
    if (!target) return;
    pointerTarget = target;
    pointerDownPos = { x: event.clientX, y: event.clientY };
    wasSelectedAtPointerDown = target.hasAttribute("data-selected");
    dragged = false;
  };

  const onPointerMoveCapture = (event: PointerEvent) => {
    if (!pointerDownPos || dragged) return;
    if (
      Math.hypot(
        event.clientX - pointerDownPos.x,
        event.clientY - pointerDownPos.y,
      ) >= DRAG_THRESHOLD_PX
    ) {
      dragged = true;
    }
  };

  let dragSourceIndex: number | null = null;
  let dragSourceUrl: string | null = null;
  let dragSourceEl: OEmbedElement | null = null;
  let dropTargetIndex: number | null = null;

  const hideDropIndicator = () => {
    dropIndicator.hidden = true;
    dropTargetIndex = null;
  };

  const clearDragState = () => {
    hideDropIndicator();
    if (dragSourceEl) {
      dragSourceEl.removeAttribute("data-dragging");
      dragSourceEl = null;
    }
    dragSourceIndex = null;
    dragSourceUrl = null;
  };

  const resolveDropPosition = (
    clientY: number,
  ): { index: number; lineTop: number } | null => {
    const blocks = [...instance.root.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement,
    );
    if (blocks.length === 0) return null;
    const hostRect = hostEl!.getBoundingClientRect();
    let chosen = blocks[blocks.length - 1]!;
    let placeAfter = true;
    for (const block of blocks) {
      const rect = block.getBoundingClientRect();
      if (clientY < rect.top + rect.height / 2) {
        chosen = block;
        placeAfter = false;
        break;
      }
      chosen = block;
      placeAfter = true;
    }
    const chosenRect = chosen.getBoundingClientRect();
    const blockIdx = getBlotIndex(chosen);
    if (blockIdx === null) return null;
    const [line] = instance.getLine(blockIdx);
    const lineLen = line ? line.length() : 1;
    return {
      index: placeAfter ? blockIdx + lineLen : blockIdx,
      lineTop: (placeAfter ? chosenRect.bottom : chosenRect.top) - hostRect.top,
    };
  };

  const onDragStartCapture = (event: DragEvent) => {
    const target = findEmbed(event, instance.root);
    if (!target || target.isInteractive) return;
    const index = getBlotIndex(target);
    const url = target.getAttribute("url") ?? "";
    if (index === null || !url) return;

    // Quill's Scroll.handleDragStart unconditionally calls event.preventDefault();
    // stopPropagation() in capture phase lets native HTML5 drag proceed for locked embeds.
    event.stopPropagation();
    dragged = true;
    wasSelectedAtPointerDown = false;
    dragSourceIndex = index;
    dragSourceUrl = url;
    dragSourceEl = target;
    target.setAttribute("data-dragging", "true");
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData(EMBED_DRAG_MIME, url);
      event.dataTransfer.setData("text/plain", url);
    }
  };

  const onDragOverCapture = (event: DragEvent) => {
    const isEmbedDrag =
      dragSourceIndex !== null ||
      Boolean(event.dataTransfer?.types.includes(EMBED_DRAG_MIME));
    if (!isEmbedDrag) return;
    event.preventDefault();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "move";
    }
    const pos = resolveDropPosition(event.clientY);
    if (!pos) {
      hideDropIndicator();
      return;
    }
    dropTargetIndex = pos.index;
    dropIndicator.style.top = `${Math.round(pos.lineTop)}px`;
    dropIndicator.hidden = false;
  };

  const onDropCapture = (event: DragEvent) => {
    const url =
      dragSourceUrl ?? event.dataTransfer?.getData(EMBED_DRAG_MIME) ?? "";
    const fromIndex = dragSourceIndex;
    if (!url || fromIndex === null) return;

    event.preventDefault();
    event.stopPropagation();
    const pos = resolveDropPosition(event.clientY);
    const rawToIndex = pos?.index ?? dropTargetIndex;
    clearDragState();
    if (rawToIndex === null) return;
    if (rawToIndex === fromIndex || rawToIndex === fromIndex + 1) return;

    const { adjustedToIndex, moveDelta } = buildMoveEmbedDelta(
      fromIndex,
      rawToIndex,
      url,
    );
    instance.updateContents(moveDelta, "user");
    instance.focus();
    instance.setSelection(adjustedToIndex, 1, "user");
    setEmbedUiState("selected", `${getProviderLabel(url)} embed moved.`);
  };

  const onDragEndCapture = () => {
    clearDragState();
  };

  const onClickCapture = (event: MouseEvent) => {
    const target = findEmbed(event, instance.root);
    const hadPointerDown = pointerTarget !== null;
    const wasDragged = dragged || (hadPointerDown && pointerTarget !== target);
    const wasSelected = hadPointerDown
      ? wasSelectedAtPointerDown
      : Boolean(target?.hasAttribute("data-selected"));
    pointerDownPos = null;
    pointerTarget = null;
    wasSelectedAtPointerDown = false;
    dragged = false;

    if (!target || event.button !== 0 || target.isInteractive) return;

    if (wasDragged) {
      event.preventDefault();
      return;
    }

    if (!wasSelected) {
      event.preventDefault();
      selectTarget(target);
    }
  };

  const onRootKeyDownCapture = (event: KeyboardEvent) => {
    const selected = getSelectedTarget();
    const interactiveEl = instance.root.querySelector<OEmbedElement>(
      'o-embed[data-interactive="true"]',
    );

    if (event.key === "Escape" && interactiveEl) {
      event.preventDefault();
      event.stopPropagation();
      interactiveEl.lock();
      selectTarget(interactiveEl);
      return;
    }

    if (
      selected &&
      (event.key === "Enter" || event.key === " ") &&
      !hasModifier(event) &&
      !selected.isInteractive
    ) {
      event.preventDefault();
      event.stopPropagation();
      selected.activate();
      return;
    }

    // Deterministic ArrowLeft/ArrowRight navigation around BlockEmbed boundaries.
    if (
      (event.key === "ArrowLeft" || event.key === "ArrowRight") &&
      !hasModifier(event) &&
      !interactiveEl
    ) {
      const range = instance.getSelection();
      if (!range) return;
      if (event.key === "ArrowLeft" && range.length === 0 && range.index > 0) {
        const [prevLine] = instance.getLine(range.index - 1);
        if (
          prevLine &&
          prevLine.domNode instanceof HTMLElement &&
          prevLine.domNode.tagName === "O-EMBED"
        ) {
          event.preventDefault();
          event.stopPropagation();
          instance.setSelection(range.index - 1, 1, "user");
          return;
        }
      }
      if (event.key === "ArrowRight" && range.length === 1 && selected) {
        event.preventDefault();
        event.stopPropagation();
        instance.setSelection(range.index + 1, 0, "user");
      }
    }
  };

  const onWcActivate = (event: Event) => {
    const embed = event.target;
    if (!(embed instanceof HTMLElement)) return;
    embed.draggable = false;
    embed.setAttribute("data-interactive", "true");
    const label = getProviderLabel(embed.getAttribute("url") ?? "");
    setEmbedUiState(
      "interactive",
      `${label} embed interactive. Click outside, press Escape, or click Lock embed to lock.`,
    );
  };

  const onWcLock = (event: Event) => {
    const embed = event.target;
    if (!(embed instanceof HTMLElement)) return;
    embed.draggable = true;
    embed.removeAttribute("data-interactive");
    const label = getProviderLabel(embed.getAttribute("url") ?? "");
    setEmbedUiState(
      embed.hasAttribute("data-selected") ? "selected" : "idle",
      `${label} embed locked.`,
    );
  };

  instance.root.addEventListener("paste", onPasteCapture, true);
  instance.root.addEventListener("pointerdown", onPointerDownCapture, true);
  instance.root.addEventListener("pointermove", onPointerMoveCapture, true);
  instance.root.addEventListener("dragstart", onDragStartCapture, true);
  instance.root.addEventListener("dragover", onDragOverCapture, true);
  instance.root.addEventListener("drop", onDropCapture, true);
  instance.root.addEventListener("dragend", onDragEndCapture, true);
  instance.root.addEventListener("click", onClickCapture, true);
  instance.root.addEventListener("keydown", onRootKeyDownCapture, true);
  instance.root.addEventListener("o-embed-activate", onWcActivate);
  instance.root.addEventListener("o-embed-lock", onWcLock);

  const delta = instance.clipboard.convert({ html: initialHtml });
  const lastOp = delta.ops[delta.ops.length - 1];
  // Keep a trailing empty line after a final BlockEmbed so the caret can sit
  // after the embed for arrow navigation, pasting, and Backspace deletion.
  if (lastOp && typeof lastOp.insert !== "string") {
    delta.insert("\n");
  }
  instance.setContents(delta, "silent");
  instance.history.clear();

  const getSelectedBlockBounds = (): {
    blockIdx: number;
    blocks: HTMLElement[];
    fromIndex: number;
    url: string;
  } | null => {
    const selected = getSelectedTarget();
    if (!selected) return null;
    const blocks = [...instance.root.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement,
    );
    const blockIdx = blocks.indexOf(selected);
    const fromIndex = getBlotIndex(selected);
    const url = selected.getAttribute("url") ?? "";
    if (blockIdx === -1 || fromIndex === null || !url) return null;
    return { blockIdx, blocks, fromIndex, url };
  };

  const syncMoveButtons = () => {
    const bounds = getSelectedBlockBounds();
    moveUpBtnEl?.setAttribute(
      "aria-disabled",
      String(!bounds || bounds.blockIdx <= 0),
    );
    moveDownBtnEl?.setAttribute(
      "aria-disabled",
      String(!bounds || bounds.blockIdx >= bounds.blocks.length - 1),
    );
  };

  moveQuillSelected = (direction: -1 | 1) => {
    const bounds = getSelectedBlockBounds();
    if (!bounds) return;
    const targetBlockIdx = bounds.blockIdx + direction;
    if (targetBlockIdx < 0 || targetBlockIdx >= bounds.blocks.length) return;
    const targetEl = bounds.blocks[targetBlockIdx]!;
    const targetStart = getBlotIndex(targetEl);
    if (targetStart === null) return;
    const [targetLine] = instance.getLine(targetStart);
    const targetLen = targetLine ? targetLine.length() : 1;
    const rawToIndex = direction === 1 ? targetStart + targetLen : targetStart;
    const { adjustedToIndex, moveDelta } = buildMoveEmbedDelta(
      bounds.fromIndex,
      rawToIndex,
      bounds.url,
    );
    instance.updateContents(moveDelta, "user");
    instance.focus();
    instance.setSelection(adjustedToIndex, 1, "user");
    syncMoveButtons();
    setEmbedUiState(
      "selected",
      direction === -1 ? "Embed moved up." : "Embed moved down.",
    );
  };

  const syncSelectedEmbed = (range: { index: number } | null) => {
    const prevSelected = getSelectedTarget();
    for (const el of instance.root.querySelectorAll('[data-selected="true"]')) {
      el.removeAttribute("data-selected");
    }
    if (!range) {
      lockAll();
      syncMoveButtons();
      setEmbedUiState("idle");
      return;
    }
    const [line] = instance.getLine(range.index);
    if (
      line &&
      line.domNode instanceof HTMLElement &&
      line.domNode.tagName === "O-EMBED"
    ) {
      const target = line.domNode as OEmbedElement;
      if (prevSelected && prevSelected !== target) {
        prevSelected.lock();
      }
      target.setAttribute("data-selected", "true");
      syncMoveButtons();
      if (!target.isInteractive) {
        const label = getProviderLabel(target.getAttribute("url") ?? "");
        setEmbedUiState(
          "selected",
          `${label} embed selected. Click again or press Enter or Space to interact.`,
        );
      }
    } else {
      lockAll();
      syncMoveButtons();
      setEmbedUiState("idle");
    }
  };
  instance.on("selection-change", syncSelectedEmbed);
  syncMoveButtons();

  const updateReadout = () => {
    htmlOutEl!.textContent = instance.getSemanticHTML();
  };
  instance.on("text-change", updateReadout);
  updateReadout();

  cleanupCurrent = () => {
    instance.root.removeEventListener("paste", onPasteCapture, true);
    instance.root.removeEventListener(
      "pointerdown",
      onPointerDownCapture,
      true,
    );
    instance.root.removeEventListener(
      "pointermove",
      onPointerMoveCapture,
      true,
    );
    instance.root.removeEventListener("dragstart", onDragStartCapture, true);
    instance.root.removeEventListener("dragover", onDragOverCapture, true);
    instance.root.removeEventListener("drop", onDropCapture, true);
    instance.root.removeEventListener("dragend", onDragEndCapture, true);
    instance.root.removeEventListener("click", onClickCapture, true);
    instance.root.removeEventListener("keydown", onRootKeyDownCapture, true);
    instance.root.removeEventListener("o-embed-activate", onWcActivate);
    instance.root.removeEventListener("o-embed-lock", onWcLock);
    dropIndicator.remove();
  };

  return instance;
}

const initialHtml = `<p>First paragraph — drag the embed above or below this text.</p><o-embed url="https://vimeo.com/76979871"></o-embed><p>Second paragraph — drop target below the embed.</p>`;
let quill = mountQuill(initialHtml);

function remountFromHtml() {
  const serialized = quill.getSemanticHTML();
  quill = mountQuill(serialized);
  window.__quill = quill;
  setEmbedUiState("idle");
  return serialized;
}

moveUpBtnEl?.addEventListener("click", () => {
  moveQuillSelected?.(-1);
});

moveDownBtnEl?.addEventListener("click", () => {
  moveQuillSelected?.(1);
});

hostEl.addEventListener(
  "keydown",
  (event: KeyboardEvent) => {
    if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        moveQuillSelected?.(-1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        moveQuillSelected?.(1);
      }
    }
  },
  true,
);

// Use aria-disabled (not disabled) so clicking Lock embed from inside a
// cross-origin iframe still fires after the capture-phase outside pointerdown.
lockBtnEl?.addEventListener("click", () => {
  for (const embed of quill.root.querySelectorAll<OEmbedElement>(
    'o-embed[data-interactive="true"]',
  )) {
    embed.lock();
  }
  quill.focus();
});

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
  remountFromHtml();
});

declare global {
  interface Window {
    __quill?: Quill;
    __reloadQuillFromHtml?: () => string;
  }
}

window.__quill = quill;
window.__reloadQuillFromHtml = remountFromHtml;
