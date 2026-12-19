/**
 * Progressive enhancement for native `<details data-nav-picker>` disclosures.
 *
 * Without JavaScript every picker remains a working `<details>` disclosure
 * with ordinary links. With JavaScript it gains top-layer popover placement,
 * responsive mobile bottom/side sheets with dialog semantics and Tab trapping,
 * mutual exclusion, Escape/outside-click/iframe-blur dismissal with focus
 * return, and arrow-key navigation across links.
 */

const CLOSE_ICON =
  '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

type PanelMode = "popover" | "sheet" | "side";

let activeController: AbortController | null = null;

function getPanelMode(): PanelMode {
  if (typeof window.matchMedia !== "function") return "popover";
  if (window.matchMedia("(height <= 30rem)").matches) return "side";
  if (window.matchMedia("(max-width: 30rem) and (height > 30rem)").matches) {
    return "sheet";
  }
  return "popover";
}

function syncSheetLock(root: Document): void {
  const hasOpenSheet = Array.from(
    root.querySelectorAll<HTMLElement>("details[data-nav-picker][open]"),
  ).some(
    (owner) => owner.dataset.panelMode && owner.dataset.panelMode !== "popover",
  );
  root.documentElement.toggleAttribute("data-sheet-open", hasOpenSheet);
}

function supportsPopover(el: HTMLElement): el is HTMLElement & {
  showPopover: () => void;
  hidePopover: () => void;
} {
  return (
    typeof (el as { showPopover?: unknown }).showPopover === "function" &&
    typeof (el as { hidePopover?: unknown }).hidePopover === "function"
  );
}

function isPopoverOpen(el: HTMLElement): boolean {
  try {
    return el.matches(":popover-open");
  } catch {
    return false;
  }
}

function ensureCloseButton(
  owner: HTMLDetailsElement,
  summary: HTMLElement,
  panel: HTMLElement,
  signal: AbortSignal,
): void {
  let head = panel.querySelector<HTMLElement>(":scope > .nav-picker-title");
  if (!head) {
    head = document.createElement("div");
    head.className = "nav-picker-title";
    head.dataset.panelHeadAdded = "";
    const label = document.createElement("span");
    label.textContent =
      summary.getAttribute("aria-label") ??
      summary.textContent?.trim() ??
      "Menu";
    head.append(label);
    panel.prepend(head);
  }
  head.querySelector("[data-picker-close]")?.remove();

  if (!head.id) {
    head.id = `nav-picker-title-${Math.random().toString(36).slice(2, 8)}`;
  }

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "nav-picker-close";
  closeBtn.dataset.pickerClose = "";
  const titleText =
    head.querySelector("span, strong")?.textContent?.trim() || "menu";
  closeBtn.setAttribute("aria-label", `Close ${titleText}`);
  closeBtn.innerHTML = CLOSE_ICON;
  closeBtn.addEventListener(
    "click",
    () => {
      owner.open = false;
      summary.focus({ preventScroll: true });
    },
    { signal },
  );
  head.append(closeBtn);
}

function syncDialogSemantics(panel: HTMLElement, mode: PanelMode): void {
  if (mode === "popover") {
    panel.removeAttribute("role");
    panel.removeAttribute("aria-modal");
    panel.removeAttribute("aria-labelledby");
    return;
  }
  const head = panel.querySelector<HTMLElement>(":scope > .nav-picker-title");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-modal", "true");
  if (head?.id) panel.setAttribute("aria-labelledby", head.id);
}

function placePanel(
  owner: HTMLDetailsElement,
  summary: HTMLElement,
  panel: HTMLElement,
  root: Document,
): void {
  const rect = summary.getBoundingClientRect();
  const isLayoutlessTest =
    !root.documentElement.clientWidth && rect.width === 0 && rect.height === 0;
  if (
    !isLayoutlessTest &&
    (!summary.getClientRects().length ||
      summary.closest("[inert]") ||
      rect.bottom <= 8 ||
      rect.top >= window.innerHeight - 8)
  ) {
    owner.open = false;
    if (supportsPopover(panel) && isPopoverOpen(panel)) {
      panel.hidePopover();
    }
    syncSheetLock(root);
    return;
  }

  const mode = getPanelMode();
  owner.dataset.panelMode = mode;
  syncDialogSemantics(panel, mode);
  syncSheetLock(root);

  if (mode !== "popover") {
    const viewportWidth =
      document.documentElement.clientWidth || window.innerWidth;
    owner.dataset.panelSide =
      rect.left + rect.width / 2 > viewportWidth / 2 ? "end" : "start";
    panel.style.left = "";
    panel.style.top = "";
    panel.style.bottom = "";
    panel.style.maxHeight = "";
    panel.style.maxWidth = "";
    return;
  }

  const viewportWidth =
    document.documentElement.clientWidth || window.innerWidth;
  panel.style.maxWidth = `${Math.max(0, viewportWidth - 16)}px`;
  const width = panel.getBoundingClientRect().width;
  const preferredLeft =
    owner.dataset.pickerAlign === "end" ? rect.right - width : rect.left;
  panel.style.left = `${Math.max(8, Math.min(preferredLeft, viewportWidth - width - 8))}px`;

  const spaceBelow = window.innerHeight - rect.bottom - 14;
  const spaceAbove = rect.top - 14;
  const openUpward = spaceBelow < 220 && spaceAbove > spaceBelow;
  panel.style.maxHeight = `${Math.max(0, Math.min(window.innerHeight - 16, openUpward ? spaceAbove : spaceBelow))}px`;
  panel.style.top = openUpward ? "auto" : `${Math.max(8, rect.bottom + 6)}px`;
  panel.style.bottom = openUpward
    ? `${window.innerHeight - rect.top + 6}px`
    : "auto";
}

/**
 * Initialize progressive enhancement on all `details[data-nav-picker]` elements.
 * Returns a cleanup function that removes listeners and releases scroll locks.
 */
export function initNavPickers(root: Document = document): () => void {
  activeController?.abort();
  const controller = new AbortController();
  activeController = controller;
  const { signal } = controller;

  const pickers = Array.from(
    root.querySelectorAll<HTMLDetailsElement>("details[data-nav-picker]"),
  );

  const closePickerMap = new Map<
    HTMLDetailsElement,
    (restoreFocus: boolean) => void
  >();

  for (const picker of pickers) {
    const summary = picker.querySelector<HTMLElement>(":scope > summary");
    const panel = picker.querySelector<HTMLElement>("[data-picker-panel]");
    if (!summary || !panel) continue;

    picker.dataset.enhanced = "";
    const topLayer = supportsPopover(panel);
    if (topLayer) panel.setAttribute("popover", "manual");

    ensureCloseButton(picker, summary, panel, signal);

    const visibleLinks = () =>
      Array.from(
        panel.querySelectorAll<HTMLAnchorElement>("a[data-picker-option]"),
      ).filter((link) => {
        if (link.hidden) return false;
        const rects = link.getClientRects();
        return (
          rects.length > 0 ||
          typeof window.matchMedia !== "function" ||
          !document.documentElement.clientWidth
        );
      });

    const closePicker = (restoreFocus: boolean) => {
      if (!picker.open && !(topLayer && isPopoverOpen(panel))) return;
      picker.open = false;
      if (topLayer && isPopoverOpen(panel)) panel.hidePopover();
      syncSheetLock(root);
      if (restoreFocus) summary.focus({ preventScroll: true });
    };

    closePickerMap.set(picker, closePicker);

    const position = () => placePanel(picker, summary, panel, root);

    picker.addEventListener(
      "toggle",
      () => {
        if (!picker.open) {
          if (topLayer && isPopoverOpen(panel)) panel.hidePopover();
          syncSheetLock(root);
          return;
        }

        // Synchronously close sibling pickers (avoids brief dual top-layer popovers).
        for (const [other, closeOther] of closePickerMap) {
          if (other !== picker) closeOther(false);
        }
        window.dispatchEvent(
          new CustomEvent("close-mobile-drawers", {
            detail: { except: "picker" },
          }),
        );

        if (topLayer && !isPopoverOpen(panel)) panel.showPopover();
        position();
        panel.scrollTop = 0;

        if (picker.open) {
          const current = panel.querySelector<HTMLElement>(
            'a[aria-current="page"]',
          );
          if (current) {
            current.focus();
          } else {
            visibleLinks()[0]?.focus({ preventScroll: true });
          }
        }
      },
      { signal },
    );

    picker.addEventListener(
      "keydown",
      (event) => {
        if (!picker.open) return;

        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          closePicker(true);
          return;
        }

        // Trap Tab focus inside modal sheet/side panels.
        if (event.key === "Tab" && picker.dataset.panelMode !== "popover") {
          const focusables = Array.from(
            panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
          ).filter(
            (el) =>
              !el.hasAttribute("disabled") && el.getClientRects().length > 0,
          );
          if (focusables.length > 0) {
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            const active = root.activeElement;
            if (event.shiftKey) {
              if (active === first || !panel.contains(active)) {
                event.preventDefault();
                last.focus();
              }
            } else if (active === last || !panel.contains(active)) {
              event.preventDefault();
              first.focus();
            }
          }
          return;
        }

        if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
          return;
        }

        const links = visibleLinks();
        if (links.length === 0) return;

        const target = event.target;
        if (target === summary && event.key === "ArrowDown") {
          event.preventDefault();
          links[0].focus();
          return;
        }

        if (target instanceof HTMLAnchorElement) {
          const index = links.indexOf(target);
          if (index === -1) return;
          event.preventDefault();
          const next =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? links.length - 1
                : (index +
                    (event.key === "ArrowDown" ? 1 : -1) +
                    links.length) %
                  links.length;
          links[next].focus();
        }
      },
      { signal },
    );

    panel.addEventListener(
      "click",
      (event) => {
        if (
          event.target instanceof Element &&
          event.target.closest("a[href]")
        ) {
          closePicker(false);
        }
      },
      { signal },
    );

    root.addEventListener(
      "click",
      (event) => {
        if (!picker.open) return;
        const target = event.target;
        if (target instanceof Node && !picker.contains(target)) {
          closePicker(false);
          return;
        }
        // Tapping a sheet backdrop lands on the panel element outside its box.
        if (target === panel && picker.dataset.panelMode !== "popover") {
          const box = panel.getBoundingClientRect();
          if (
            event.clientX < box.left ||
            event.clientX > box.right ||
            event.clientY < box.top ||
            event.clientY > box.bottom
          ) {
            closePicker(false);
          }
        }
      },
      { signal },
    );

    root.addEventListener(
      "focusin",
      (event) => {
        if (
          picker.open &&
          event.target instanceof Node &&
          !picker.contains(event.target)
        ) {
          closePicker(false);
        }
      },
      { signal },
    );

    // Close picker when user clicks/tabs into a cross-origin iframe (e.g. YouTube embed).
    window.addEventListener(
      "blur",
      () => {
        if (picker.open && root.activeElement instanceof HTMLIFrameElement) {
          closePicker(false);
        }
      },
      { signal },
    );

    window.addEventListener(
      "close-mobile-drawers",
      (event) => {
        const detail = (event as CustomEvent<{ except?: string }>).detail;
        if (detail?.except !== "picker") closePicker(false);
      },
      { signal },
    );

    window.addEventListener(
      "resize",
      () => {
        if (picker.open) position();
      },
      { signal },
    );

    let scrollRaf = 0;
    root.addEventListener(
      "scroll",
      (event) => {
        if (
          !picker.open ||
          picker.dataset.panelMode !== "popover" ||
          scrollRaf ||
          (event.target instanceof Node && panel.contains(event.target))
        ) {
          return;
        }
        scrollRaf = window.requestAnimationFrame(() => {
          scrollRaf = 0;
          if (picker.open && picker.dataset.panelMode === "popover") {
            position();
          }
        });
      },
      { capture: true, signal },
    );
  }

  return () => {
    controller.abort();
    root.documentElement.removeAttribute("data-sheet-open");
  };
}
