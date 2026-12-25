import { createEmptyHistoryState, registerHistory } from "@lexical/history";
import { $generateHtmlFromNodes, $generateNodesFromDOM } from "@lexical/html";
import { registerRichText } from "@lexical/rich-text";
import { mergeRegister } from "@lexical/utils";
import { getProviderFromUrl } from "@social-embed/lib";
import "@social-embed/wc";
import type { OEmbedElement } from "@social-embed/wc";
import {
  $createNodeSelection,
  $createParagraphNode,
  $getNearestNodeFromDOMNode,
  $getNodeByKey,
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
  type NodeKey,
} from "lexical";
import { $createOEmbedNode, $isOEmbedNode, OEmbedNode } from "./oembed-node";
import "./style.css";

const DRAG_THRESHOLD_PX = 5;
const EMBED_DRAG_MIME = "application/x-social-embed-key";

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

type EmbedState = "idle" | "selected" | "interactive";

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

let moveLexicalSelected: ((direction: -1 | 1) => void) | null = null;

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

  const lockAll = () => {
    for (const embed of editorEl!.querySelectorAll<OEmbedElement>("o-embed")) {
      embed.lock();
    }
  };

  const getSelectedTarget = (): OEmbedElement | null => {
    return editorEl!.querySelector<OEmbedElement>(
      'o-embed[data-selected="true"]',
    );
  };

  const selectTargetNode = (target: OEmbedElement) => {
    instance.update(
      () => {
        const node = $getNearestNodeFromDOMNode(target);
        if (!$isOEmbedNode(node)) return;
        const selection = $createNodeSelection();
        selection.add(node.getKey());
        $setSelection(selection);
      },
      { discrete: true },
    );
  };

  let pointerDownPos: { x: number; y: number } | null = null;
  let pointerTarget: OEmbedElement | null = null;
  let wasSelectedAtPointerDown = false;
  let dragged = false;

  const onPointerDownCapture = (event: PointerEvent) => {
    if (event.button !== 0) {
      pointerDownPos = null;
      pointerTarget = null;
      wasSelectedAtPointerDown = false;
      dragged = false;
      return;
    }
    const target = findEmbed(event, editorEl!);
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

  const dropIndicator = document.createElement("div");
  dropIndicator.className = "drop-indicator";
  dropIndicator.hidden = true;
  editorEl!.parentElement?.append(dropIndicator);

  let dragSourceKey: NodeKey | null = null;
  let dragSourceEl: OEmbedElement | null = null;

  const hideDropIndicator = () => {
    dropIndicator.hidden = true;
  };

  const clearDragState = () => {
    hideDropIndicator();
    if (dragSourceEl) {
      dragSourceEl.removeAttribute("data-dragging");
      dragSourceEl = null;
    }
    dragSourceKey = null;
  };

  const resolveDropTarget = (
    clientY: number,
  ): { el: HTMLElement; lineTop: number; placeAfter: boolean } | null => {
    const blocks = [...editorEl!.children].filter(
      (el): el is HTMLElement => el instanceof HTMLElement,
    );
    if (blocks.length === 0) return null;
    const parentRect = (
      editorEl!.parentElement ?? editorEl!
    ).getBoundingClientRect();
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
    return {
      el: chosen,
      lineTop:
        (placeAfter ? chosenRect.bottom : chosenRect.top) - parentRect.top,
      placeAfter,
    };
  };

  const onDragStartCapture = (event: DragEvent) => {
    const target = findEmbed(event, editorEl!);
    if (!target || target.isInteractive) return;
    let matchedKey: NodeKey | null = null;
    let matchedUrl = "";
    // Pass { editor: instance } so $getNearestNodeFromDOMNode resolves outside updates.
    instance.getEditorState().read(
      () => {
        const node = $getNearestNodeFromDOMNode(target);
        if ($isOEmbedNode(node)) {
          matchedKey = node.getKey();
          matchedUrl = node.getUrl();
        }
      },
      { editor: instance },
    );
    if (!matchedKey) return;
    dragged = true;
    wasSelectedAtPointerDown = false;
    dragSourceKey = matchedKey;
    dragSourceEl = target;
    target.setAttribute("data-dragging", "true");
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = "move";
      event.dataTransfer.setData(EMBED_DRAG_MIME, matchedKey);
      event.dataTransfer.setData("text/plain", matchedUrl);
    }
    event.stopPropagation();
  };

  const onDragOverCapture = (event: DragEvent) => {
    const isEmbedDrag =
      dragSourceKey !== null ||
      Boolean(event.dataTransfer?.types.includes(EMBED_DRAG_MIME));
    if (!isEmbedDrag) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = "move";
    }
    const pos = resolveDropTarget(event.clientY);
    if (!pos) {
      hideDropIndicator();
      return;
    }
    dropIndicator.style.top = `${Math.round(pos.lineTop)}px`;
    dropIndicator.hidden = false;
  };

  const resetEmbedHostState = (key: string) => {
    const dom = instance.getElementByKey(key);
    if (dom instanceof HTMLElement) {
      if ("lock" in dom && typeof (dom as OEmbedElement).lock === "function") {
        (dom as OEmbedElement).lock();
      }
      dom.draggable = true;
      dom.removeAttribute("data-interactive");
    }
  };

  const onDropCapture = (event: DragEvent) => {
    const sourceKey =
      dragSourceKey ?? event.dataTransfer?.getData(EMBED_DRAG_MIME) ?? null;
    if (!sourceKey) return;
    event.preventDefault();
    event.stopPropagation();
    const pos = resolveDropTarget(event.clientY);
    clearDragState();
    if (!pos) return;

    let moved = false;
    instance.update(
      () => {
        const sourceNode = $getNodeByKey(sourceKey);
        if (!$isOEmbedNode(sourceNode)) return;
        const targetNode = $getNearestNodeFromDOMNode(pos.el);
        if (!targetNode) return;
        const topTarget = targetNode.getTopLevelElement();
        if (!topTarget || topTarget.getKey() === sourceNode.getKey()) return;
        if (
          (pos.placeAfter &&
            topTarget.getNextSibling()?.getKey() === sourceNode.getKey()) ||
          (!pos.placeAfter &&
            topTarget.getPreviousSibling()?.getKey() === sourceNode.getKey())
        ) {
          return;
        }
        resetEmbedHostState(sourceNode.getKey());
        if (pos.placeAfter) {
          topTarget.insertAfter(sourceNode);
        } else {
          topTarget.insertBefore(sourceNode);
        }
        const sel = $createNodeSelection();
        sel.add(sourceNode.getKey());
        $setSelection(sel);
        moved = true;
      },
      { discrete: true },
    );
    if (!moved) return;
    syncMoveButtons();
    setEmbedUiState("selected", "Embed moved.");
  };

  const onDragEndCapture = () => {
    clearDragState();
  };

  // Stop click propagation in capture phase on both clicks so Lexical's root
  // click handler does not clear NodeSelection and immediately re-lock on touch.
  const onClickCapture = (event: MouseEvent) => {
    const target = findEmbed(event, editorEl!);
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

    event.preventDefault();
    event.stopPropagation();
    if (!wasSelected) {
      selectTargetNode(target);
      editorEl!.focus();
      return;
    }
    target.activate();
  };

  const onKeyDownCapture = (event: KeyboardEvent) => {
    const selected = getSelectedTarget();
    const interactiveEl = editorEl!.querySelector<OEmbedElement>(
      'o-embed[data-interactive="true"]',
    );

    if (event.key === "Escape" && interactiveEl) {
      event.preventDefault();
      event.stopPropagation();
      interactiveEl.lock();
      selectTargetNode(interactiveEl);
      editorEl!.focus();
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

  editorEl!.addEventListener("pointerdown", onPointerDownCapture, true);
  editorEl!.addEventListener("pointermove", onPointerMoveCapture, true);
  editorEl!.addEventListener("dragstart", onDragStartCapture, true);
  editorEl!.addEventListener("dragover", onDragOverCapture, true);
  editorEl!.addEventListener("drop", onDropCapture, true);
  editorEl!.addEventListener("dragend", onDragEndCapture, true);
  editorEl!.addEventListener("click", onClickCapture, true);
  editorEl!.addEventListener("keydown", onKeyDownCapture, true);
  editorEl!.addEventListener("o-embed-activate", onWcActivate);
  editorEl!.addEventListener("o-embed-lock", onWcLock);

  const syncMoveButtons = () => {
    let canUp = false;
    let canDown = false;
    instance.getEditorState().read(
      () => {
        const sel = $getSelection();
        if (!$isNodeSelection(sel)) return;
        const embed = sel.getNodes().find((n) => $isOEmbedNode(n));
        if (!embed) return;
        canUp = Boolean(embed.getPreviousSibling());
        canDown = Boolean(embed.getNextSibling());
      },
      { editor: instance },
    );
    moveUpBtnEl?.setAttribute("aria-disabled", String(!canUp));
    moveDownBtnEl?.setAttribute("aria-disabled", String(!canDown));
  };

  moveLexicalSelected = (direction: -1 | 1) => {
    let moved = false;
    instance.update(
      () => {
        const sel = $getSelection();
        if (!$isNodeSelection(sel)) return;
        const embed = sel.getNodes().find((n) => $isOEmbedNode(n));
        if (!embed) return;
        const sibling =
          direction === -1
            ? embed.getPreviousSibling()
            : embed.getNextSibling();
        if (!sibling) return;
        resetEmbedHostState(embed.getKey());
        if (direction === -1) {
          sibling.insertBefore(embed);
        } else {
          sibling.insertAfter(embed);
        }
        const nextSel = $createNodeSelection();
        nextSel.add(embed.getKey());
        $setSelection(nextSel);
        moved = true;
      },
      { discrete: true },
    );
    if (!moved) return;
    editorEl!.focus();
    syncMoveButtons();
    setEmbedUiState(
      "selected",
      direction === -1 ? "Embed moved up." : "Embed moved down.",
    );
  };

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
      const selectedDoms = new Set<HTMLElement>();
      editorState.read(() => {
        const selection = $getSelection();
        if (!$isNodeSelection(selection)) return;
        for (const node of selection.getNodes()) {
          if (!$isOEmbedNode(node)) continue;
          const dom = instance.getElementByKey(node.getKey());
          if (dom) selectedDoms.add(dom);
        }
      });

      for (const el of editorEl!.querySelectorAll<HTMLElement>(
        '[data-selected="true"]',
      )) {
        if (!selectedDoms.has(el)) {
          el.removeAttribute("data-selected");
        }
      }

      if (selectedDoms.size === 0) {
        lockAll();
        syncMoveButtons();
        setEmbedUiState("idle");
        return;
      }

      for (const dom of selectedDoms) {
        dom.setAttribute("data-selected", "true");
        syncMoveButtons();
        if (!(dom as OEmbedElement).isInteractive) {
          const label = getProviderLabel(dom.getAttribute("url") ?? "");
          setEmbedUiState(
            "selected",
            `${label} embed selected. Click again or press Enter or Space to interact.`,
          );
        }
      }
    }),
  );

  loadHtml(instance, initialHtml);
  htmlOutEl!.textContent = serializeHtml(instance);

  return {
    cleanup: () => {
      editorEl!.removeEventListener("pointerdown", onPointerDownCapture, true);
      editorEl!.removeEventListener("pointermove", onPointerMoveCapture, true);
      editorEl!.removeEventListener("dragstart", onDragStartCapture, true);
      editorEl!.removeEventListener("dragover", onDragOverCapture, true);
      editorEl!.removeEventListener("drop", onDropCapture, true);
      editorEl!.removeEventListener("dragend", onDragEndCapture, true);
      editorEl!.removeEventListener("click", onClickCapture, true);
      editorEl!.removeEventListener("keydown", onKeyDownCapture, true);
      editorEl!.removeEventListener("o-embed-activate", onWcActivate);
      editorEl!.removeEventListener("o-embed-lock", onWcLock);
      dropIndicator.remove();
      unregister();
      instance.setRootElement(null);
    },
    editor: instance,
  };
}

const initialHtml = `<p>First paragraph — drag the embed above or below this text.</p><o-embed url="https://vimeo.com/76979871"></o-embed><p>Second paragraph — drop target below the embed.</p>`;
let current = mountLexical(initialHtml);

function remountFromHtml() {
  const serialized = serializeHtml(current.editor);
  current.cleanup();
  current = mountLexical(serialized);
  window.__lexicalEditor = current.editor;
  setEmbedUiState("idle");
  return serialized;
}

moveUpBtnEl?.addEventListener("click", () => {
  moveLexicalSelected?.(-1);
});

moveDownBtnEl?.addEventListener("click", () => {
  moveLexicalSelected?.(1);
});

editorEl.addEventListener(
  "keydown",
  (event: KeyboardEvent) => {
    if (event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
      if (event.key === "ArrowUp") {
        event.preventDefault();
        event.stopPropagation();
        moveLexicalSelected?.(-1);
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        event.stopPropagation();
        moveLexicalSelected?.(1);
      }
    }
  },
  true,
);

// Use aria-disabled (not disabled) so clicking Lock embed from inside a
// cross-origin iframe still fires after the capture-phase outside pointerdown.
lockBtnEl?.addEventListener("click", () => {
  for (const embed of editorEl.querySelectorAll<OEmbedElement>(
    'o-embed[data-interactive="true"]',
  )) {
    embed.lock();
  }
  editorEl.focus();
});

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
window.__reloadLexicalFromHtml = remountFromHtml;
