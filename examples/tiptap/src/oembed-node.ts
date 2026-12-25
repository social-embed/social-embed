import { getProviderFromUrl } from "@social-embed/lib";
import type { OEmbedElement } from "@social-embed/wc";
import { Node, mergeAttributes } from "@tiptap/core";
import { NodeSelection, Plugin } from "@tiptap/pm/state";

export type EmbedState = "idle" | "selected" | "interactive";

const DRAG_THRESHOLD_PX = 5;

export interface OEmbedNodeOptions {
  onStateChange?: (state: EmbedState, message?: string) => void;
}

function getProviderLabel(url: string): string {
  return getProviderFromUrl(url)?.name ?? "Media";
}

function hasModifier(event: KeyboardEvent): boolean {
  return event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
}

export function createOEmbedNode(options: OEmbedNodeOptions = {}) {
  const { onStateChange } = options;

  return Node.create({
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
      return ({ editor, getPos, node }) => {
        const url = node.attrs.url ? String(node.attrs.url) : "";
        const providerLabel = getProviderLabel(url);
        const embed = document.createElement("o-embed") as OEmbedElement;
        if (url) embed.setAttribute("url", url);
        embed.setAttribute("activation", "click");
        embed.className = "oembed-node-view";
        embed.contentEditable = "false";
        embed.draggable = true;
        embed.tabIndex = -1;
        embed.setAttribute("data-drag-handle", "");

        let selected = false;
        let selectedAtPointerDown = false;
        let pointerDownPos: { x: number; y: number } | null = null;
        let dragged = false;

        const onPointerDown = (event: PointerEvent) => {
          if (event.button !== 0) {
            pointerDownPos = null;
            selectedAtPointerDown = false;
            dragged = false;
            return;
          }
          selectedAtPointerDown = selected;
          pointerDownPos = { x: event.clientX, y: event.clientY };
          dragged = false;
        };

        const onPointerMove = (event: PointerEvent) => {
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

        const onDragStart = () => {
          dragged = true;
          selectedAtPointerDown = false;
          embed.setAttribute("data-dragging", "true");
          embed.lock();
        };

        const onDragEnd = () => {
          embed.removeAttribute("data-dragging");
        };

        const onClickCapture = (event: MouseEvent) => {
          const hadPointerDown = pointerDownPos !== null;
          const wasDragged = dragged;
          const wasSelected = hadPointerDown ? selectedAtPointerDown : selected;
          pointerDownPos = null;
          selectedAtPointerDown = false;
          dragged = false;

          if (event.button !== 0 || embed.isInteractive) return;

          if (wasDragged) {
            event.preventDefault();
            return;
          }

          // Click 1 selects the node without letting <o-embed> activate.
          if (!wasSelected) {
            event.preventDefault();
            const pos = typeof getPos === "function" ? getPos() : undefined;
            if (typeof pos === "number") {
              editor.view.dispatch(
                editor.state.tr.setSelection(
                  NodeSelection.create(editor.state.doc, pos),
                ),
              );
              editor.view.focus();
            }
          }
        };

        const onActivateEvent = () => {
          embed.draggable = false;
          embed.setAttribute("data-interactive", "true");
          onStateChange?.(
            "interactive",
            `${providerLabel} embed interactive. Click outside, press Escape, or click Lock embed to lock.`,
          );
        };

        const onLockEvent = () => {
          embed.draggable = true;
          embed.removeAttribute("data-interactive");
          onStateChange?.(
            selected ? "selected" : "idle",
            `${providerLabel} embed locked.`,
          );
        };

        const onManualLockRequest = () => {
          embed.lock();
          editor.view.focus();
        };

        embed.addEventListener("pointerdown", onPointerDown, true);
        embed.addEventListener("pointermove", onPointerMove, true);
        embed.addEventListener("dragstart", onDragStart, true);
        embed.addEventListener("dragend", onDragEnd, true);
        embed.addEventListener("click", onClickCapture, true);
        embed.addEventListener("oembed-request-lock", onManualLockRequest);
        embed.addEventListener("o-embed-activate", onActivateEvent);
        embed.addEventListener("o-embed-lock", onLockEvent);

        return {
          deselectNode() {
            selected = false;
            selectedAtPointerDown = false;
            embed.classList.remove("ProseMirror-selectednode");
            if (embed.isInteractive) {
              embed.lock();
            } else {
              onStateChange?.("idle");
            }
          },
          destroy() {
            embed.removeEventListener("pointerdown", onPointerDown, true);
            embed.removeEventListener("pointermove", onPointerMove, true);
            embed.removeEventListener("dragstart", onDragStart, true);
            embed.removeEventListener("dragend", onDragEnd, true);
            embed.removeEventListener("click", onClickCapture, true);
            embed.removeEventListener(
              "oembed-request-lock",
              onManualLockRequest,
            );
            embed.removeEventListener("o-embed-activate", onActivateEvent);
            embed.removeEventListener("o-embed-lock", onLockEvent);
          },
          dom: embed,
          // Keep selection mutations visible so the caret cannot trap inside
          // contentEditable="false" DOM (see TipTap NodeView.ts).
          ignoreMutation: (mutation) => mutation.type !== "selection",
          selectNode() {
            selected = true;
            embed.classList.add("ProseMirror-selectednode");
            if (!embed.isInteractive) {
              onStateChange?.(
                "selected",
                `${providerLabel} embed selected. Drag to move, or click again / press Enter or Space to interact.`,
              );
            }
          },
          stopEvent(event) {
            return embed.isInteractive && event.type !== "keydown";
          },
        };
      };
    },

    addProseMirrorPlugins() {
      return [
        new Plugin({
          props: {
            handleDrop(view, event, slice, moved) {
              if (!moved || slice.content.childCount !== 1) return false;
              const draggedNode = slice.content.firstChild;
              if (!draggedNode || draggedNode.type.name !== "oEmbed") {
                return false;
              }
              const { selection } = view.state;
              if (
                !(selection instanceof NodeSelection) ||
                !selection.node.eq(draggedNode)
              ) {
                return false;
              }

              // Resolve the nearest top-level block midpoint so drops on the
              // bottom half of a paragraph place the embed cleanly after it.
              const children = [...view.dom.children].filter(
                (el): el is HTMLElement => el instanceof HTMLElement,
              );
              if (children.length === 0) return false;
              let targetEl = children[children.length - 1]!;
              let placeAfter = true;
              for (const child of children) {
                const rect = child.getBoundingClientRect();
                if (event.clientY < rect.top + rect.height / 2) {
                  targetEl = child;
                  placeAfter = false;
                  break;
                }
                targetEl = child;
                placeAfter = true;
              }
              const domPos = view.posAtDOM(targetEl, 0);
              const $domPos = view.state.doc.resolve(domPos);
              const blockPos = $domPos.depth >= 1 ? $domPos.before(1) : domPos;
              const blockNode = view.state.doc.nodeAt(blockPos);
              const targetPos =
                placeAfter && blockNode
                  ? blockPos + blockNode.nodeSize
                  : blockPos;
              const from = selection.from;
              const to = selection.to;
              if (targetPos === from || targetPos === to) {
                event.preventDefault();
                return true;
              }

              event.preventDefault();
              let tr = view.state.tr.delete(from, to);
              const mapped = tr.mapping.map(targetPos);
              tr = tr.insert(mapped, draggedNode);
              tr = tr.setSelection(NodeSelection.create(tr.doc, mapped));
              view.dispatch(tr);
              onStateChange?.("selected", "Embed moved.");
              return true;
            },
            handleKeyDown(view, event) {
              const { selection } = view.state;
              if (
                !(selection instanceof NodeSelection) ||
                selection.node.type.name !== "oEmbed"
              ) {
                return false;
              }
              const dom = view.nodeDOM(selection.from);
              if (!(dom instanceof HTMLElement)) return false;

              if (
                (event.key === "Enter" || event.key === " ") &&
                !hasModifier(event) &&
                !dom.hasAttribute("data-interactive")
              ) {
                event.preventDefault();
                (dom as OEmbedElement).activate();
                return true;
              }

              if (
                event.key === "Escape" &&
                dom.hasAttribute("data-interactive")
              ) {
                event.preventDefault();
                dom.dispatchEvent(new CustomEvent("oembed-request-lock"));
                return true;
              }

              return false;
            },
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
      return [
        {
          getAttrs: (el) => {
            if (!(el instanceof HTMLElement)) return false;
            const url = el.getAttribute("url")?.trim();
            return url ? { url } : false;
          },
          tag: "o-embed[url]",
        },
      ];
    },

    renderHTML({ HTMLAttributes }) {
      return ["o-embed", mergeAttributes(HTMLAttributes)];
    },
  });
}
