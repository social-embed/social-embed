/**
 * Interactive pan/zoom modal viewer for rendered Mermaid diagrams.
 *
 * Keeps native article scrolling and page zoom intact; only the open `<dialog>`
 * viewer captures pinch, wheel, drag, and keyboard pan/zoom gestures.
 * Modeled after gp-sphinx's sphinx-gp-mermaid viewer and parataxic's diagramZoom.
 */

interface Point {
  x: number;
  y: number;
}

interface Fraction {
  u: number;
  v: number;
}

const MAX_SCALE = 8;
const ZOOM_STEP = 1.25;
const MIN_LABEL_REM = 0.875;

const enhancedNodes = new WeakSet<HTMLElement>();

function svgIcon(path: string): string {
  return `<svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}

function pointFraction(element: Element, point: Point): Fraction {
  const box = element.getBoundingClientRect();
  if (!box.width || !box.height) return { u: 0.5, v: 0.5 };
  return {
    u: (point.x - box.left) / box.width,
    v: (point.y - box.top) / box.height,
  };
}

function getSvgDimensions(
  svg: SVGSVGElement,
): { width: number; height: number } | null {
  const vb = svg.viewBox?.baseVal;
  if (vb && vb.width > 0 && vb.height > 0) {
    return { height: vb.height, width: vb.width };
  }
  const attr = svg
    .getAttribute("viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map(Number);
  if (attr?.length === 4 && attr[2] > 0 && attr[3] > 0) {
    return { height: attr[3], width: attr[2] };
  }
  const rect = svg.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    return { height: rect.height, width: rect.width };
  }
  return null;
}

function getSmallestLabelPx(svg: SVGSVGElement): number {
  let smallest = Number.POSITIVE_INFINITY;
  for (const el of svg.querySelectorAll(
    "text, tspan, .nodeLabel, foreignObject p",
  )) {
    if (!el.textContent?.trim()) continue;
    const size = Number.parseFloat(getComputedStyle(el).fontSize);
    if (size > 0) smallest = Math.min(smallest, size);
  }
  return Number.isFinite(smallest) ? smallest : 14;
}

function getDiagramTitle(node: HTMLElement, svg: SVGSVGElement): string {
  return (
    svg.querySelector("title")?.textContent?.trim() ||
    node.getAttribute("aria-label")?.trim() ||
    "Diagram"
  );
}

interface GestureCallbacks {
  start: (point: Point) => { fixed: Fraction; scale: number };
  pinch: (
    origin: { fixed: Fraction; scale: number; distance: number },
    factor: number,
    point: Point,
  ) => void;
  doubleTap: (point: Point) => void;
}

function bindViewerGestures(
  view: HTMLElement,
  signal: AbortSignal,
  callbacks: GestureCallbacks,
): () => void {
  const contacts = new Map<number, Point>();
  let dragOrigin: { x: number; y: number; left: number; top: number } | null =
    null;
  let pinchOrigin: { fixed: Fraction; scale: number; distance: number } | null =
    null;
  let lastTap: { x: number; y: number; time: number } | null = null;
  let moved = false;

  const reset = () => {
    for (const id of contacts.keys()) {
      if (view.hasPointerCapture(id)) view.releasePointerCapture(id);
    }
    contacts.clear();
    dragOrigin = null;
    pinchOrigin = null;
    lastTap = null;
  };

  const getPair = () => {
    const [a, b] = contacts.values();
    return {
      distance: Math.max(12, Math.hypot(a.x - b.x, a.y - b.y)),
      x: (a.x + b.x) / 2,
      y: (a.y + b.y) / 2,
    };
  };

  const rebase = () => {
    if (contacts.size >= 2) {
      const pair = getPair();
      pinchOrigin = { ...callbacks.start(pair), distance: pair.distance };
      dragOrigin = null;
    } else if (contacts.size === 1) {
      const [first] = contacts.values();
      dragOrigin = {
        left: view.scrollLeft,
        top: view.scrollTop,
        x: first.x,
        y: first.y,
      };
      pinchOrigin = null;
    } else {
      dragOrigin = null;
      pinchOrigin = null;
    }
  };

  view.addEventListener(
    "pointerdown",
    (event) => {
      if (
        event.button !== 0 ||
        (event.target instanceof Element && event.target.closest("a, button"))
      ) {
        return;
      }
      const box = view.getBoundingClientRect();
      if (
        event.clientX >= box.left + view.clientWidth ||
        event.clientY >= box.top + view.clientHeight
      ) {
        return;
      }
      view.focus({ preventScroll: true });
      try {
        view.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic pointer events cannot be captured.
      }
      contacts.set(event.pointerId, { x: event.clientX, y: event.clientY });
      moved = contacts.size > 1;
      if (moved) lastTap = null;
      if (contacts.size <= 2) rebase();
    },
    { signal },
  );

  view.addEventListener(
    "pointermove",
    (event) => {
      if (!contacts.has(event.pointerId)) return;
      const point = { x: event.clientX, y: event.clientY };
      contacts.set(event.pointerId, point);
      if (contacts.size >= 2 && pinchOrigin) {
        const [a, b] = contacts.keys();
        if (event.pointerId !== a && event.pointerId !== b) return;
        const pair = getPair();
        callbacks.pinch(
          pinchOrigin,
          pair.distance / pinchOrigin.distance,
          pair,
        );
      } else if (dragOrigin) {
        const dx = point.x - dragOrigin.x;
        const dy = point.y - dragOrigin.y;
        if (!moved && Math.hypot(dx, dy) < 5) return;
        moved = true;
        view.scrollTo(dragOrigin.left - dx, dragOrigin.top - dy);
      }
    },
    { signal },
  );

  const lift = (event: PointerEvent) => {
    const [a, b] = contacts.keys();
    if (!contacts.delete(event.pointerId)) return;
    if (!moved && event.type === "pointerup") {
      const point = {
        time: event.timeStamp,
        x: event.clientX,
        y: event.clientY,
      };
      if (
        lastTap &&
        point.time - lastTap.time < 350 &&
        Math.hypot(point.x - lastTap.x, point.y - lastTap.y) < 24
      ) {
        callbacks.doubleTap(point);
        lastTap = null;
      } else {
        lastTap = point;
      }
    } else {
      lastTap = null;
    }
    if (event.pointerId === a || event.pointerId === b) rebase();
  };

  for (const type of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const) {
    view.addEventListener(type, lift, { signal });
  }
  view.addEventListener("blur", reset, { signal });
  window.addEventListener("blur", reset, { signal });
  document.addEventListener("visibilitychange", reset, { signal });

  return reset;
}

function openMermaidViewer(
  preNode: HTMLElement,
  svg: SVGSVGElement,
  trigger: HTMLButtonElement,
  initialFocus: Fraction,
  opensWhole: boolean,
): void {
  if (
    typeof HTMLDialogElement === "undefined" ||
    !HTMLDialogElement.prototype.showModal
  ) {
    return;
  }

  const dims = getSvgDimensions(svg);
  if (!dims) return;

  const title = getDiagramTitle(preNode, svg);
  const dialog = document.createElement("dialog");
  dialog.className = "mermaid-viewer";
  dialog.setAttribute("aria-label", title);
  dialog.innerHTML = `
    <div class="mermaid-viewer-heading">
      <span class="mermaid-viewer-title"></span>
      <button type="button" data-action="close" aria-label="Close diagram" title="Close (Esc)" autofocus>
        ${svgIcon("M4 4l12 12M4 16L16 4")}
      </button>
    </div>
    <div class="mermaid-viewer-viewport" role="region" tabindex="0"
         aria-label="Diagram view"
         aria-description="Arrow keys pan. Plus and minus zoom. Zero fits the diagram. One resets to 100%.">
      <div class="mermaid-viewer-stage"></div>
    </div>
    <div class="mermaid-viewer-controls">
      <div class="mermaid-viewer-group" role="group" aria-label="Pan">
        <button type="button" data-action="left" aria-label="Pan left" title="Pan left">${svgIcon("M17 10H3m6-6-6 6 6 6")}</button>
        <button type="button" data-action="right" aria-label="Pan right" title="Pan right">${svgIcon("M3 10h14m-6-6 6 6-6 6")}</button>
        <button type="button" data-action="up" aria-label="Pan up" title="Pan up">${svgIcon("M10 17V3m-6 6 6-6 6 6")}</button>
        <button type="button" data-action="down" aria-label="Pan down" title="Pan down">${svgIcon("M10 3v14m-6-6 6 6 6-6")}</button>
      </div>
      <div class="mermaid-viewer-scale">
        <div class="mermaid-viewer-group" role="group" aria-label="Diagram size">
          <button type="button" data-action="fit" aria-label="Fit to screen" title="Fit to screen (0)">Fit</button>
          <button type="button" data-action="actual" title="Actual size (1)">100%</button>
        </div>
        <div class="mermaid-viewer-group" role="group" aria-label="Zoom">
          <button type="button" data-action="out" aria-label="Zoom out" title="Zoom out (-)">${svgIcon("M3 10h14")}</button>
          <output class="mermaid-viewer-level" aria-label="Zoom level"></output>
          <button type="button" data-action="in" aria-label="Zoom in" title="Zoom in (+)">${svgIcon("M3 10h14M10 3v14")}</button>
        </div>
      </div>
    </div>
  `;

  const titleEl = dialog.querySelector<HTMLElement>(".mermaid-viewer-title");
  if (titleEl) titleEl.textContent = title;
  const view = dialog.querySelector<HTMLElement>(".mermaid-viewer-viewport");
  const stage = dialog.querySelector<HTMLElement>(".mermaid-viewer-stage");
  const level = dialog.querySelector<HTMLOutputElement>(
    ".mermaid-viewer-level",
  );
  if (!view || !stage || !level) return;

  const buttons = Object.fromEntries(
    Array.from(
      dialog.querySelectorAll<HTMLButtonElement>("[data-action]"),
      (btn) => [btn.dataset.action ?? "", btn],
    ),
  );

  // Preserve inline layout height while borrowing the live SVG (0 CLS).
  const prevMinWidth = svg.style.minWidth;
  const prevWidth = svg.style.width;
  const prevHeight = svg.style.height;
  const prevMaxWidth = svg.style.maxWidth;
  const placeholder = document.createElement("div");
  placeholder.style.height = `${svg.getBoundingClientRect().height}px`;

  document.body.append(dialog);
  dialog.showModal();
  svg.replaceWith(placeholder);
  svg.style.minWidth = "";
  svg.style.maxWidth = "none";
  svg.style.width = "100%";
  svg.style.height = "auto";
  stage.append(svg);

  const lifetime = new AbortController();
  const { signal } = lifetime;

  const fitScale = (box: DOMRect) => {
    const styles = getComputedStyle(view);
    const padX =
      (Number.parseFloat(styles.paddingLeft) || 0) +
      (Number.parseFloat(styles.paddingRight) || 0);
    const padY =
      (Number.parseFloat(styles.paddingTop) || 0) +
      (Number.parseFloat(styles.paddingBottom) || 0);
    const innerW = Math.max(1, box.width - padX);
    const innerH = Math.max(1, box.height - padY);
    return Math.min(innerW / dims.width, innerH / dims.height, MAX_SCALE);
  };

  let previousBox = view.getBoundingClientRect();
  let fit = fitScale(previousBox);
  const rem =
    Number.parseFloat(getComputedStyle(document.documentElement).fontSize) ||
    16;
  const readable = (MIN_LABEL_REM * rem) / getSmallestLabelPx(svg);
  // If the inline diagram was horizontally cropped on a small screen, start fitted
  // to the whole diagram so the user sees the full overview immediately.
  let fitting = opensWhole || fit >= readable;
  let scale = 1;
  let middle: Fraction = initialFocus;

  const centerPoint = (): Point => {
    const box = view.getBoundingClientRect();
    return {
      x: box.left + view.clientWidth / 2,
      y: box.top + view.clientHeight / 2,
    };
  };

  const syncButtons = () => {
    middle = pointFraction(stage, centerPoint());
    const {
      scrollLeft,
      scrollTop,
      scrollWidth,
      scrollHeight,
      clientWidth,
      clientHeight,
    } = view;
    buttons.left?.setAttribute("aria-disabled", String(scrollLeft <= 0));
    buttons.right?.setAttribute(
      "aria-disabled",
      String(scrollLeft + clientWidth >= scrollWidth - 1),
    );
    buttons.up?.setAttribute("aria-disabled", String(scrollTop <= 0));
    buttons.down?.setAttribute(
      "aria-disabled",
      String(scrollTop + clientHeight >= scrollHeight - 1),
    );
  };

  const applyZoom = (
    next: number,
    fixed: Fraction = middle,
    at: Point = centerPoint(),
  ) => {
    const minScale = Math.min(1, fit);
    scale = Math.max(minScale, Math.min(next, MAX_SCALE));
    stage.style.width = `${dims.width * scale}px`;
    const box = stage.getBoundingClientRect();
    view.scrollBy(
      box.left + fixed.u * box.width - at.x,
      box.top + fixed.v * box.height - at.y,
    );
    level.value = `${Math.round(scale * 100)}%`;
    buttons.out?.setAttribute(
      "aria-disabled",
      String(scale <= minScale + 0.001),
    );
    buttons.in?.setAttribute(
      "aria-disabled",
      String(scale >= MAX_SCALE - 0.001),
    );
    buttons.fit?.setAttribute("aria-pressed", String(fitting));
    buttons.actual?.setAttribute(
      "aria-pressed",
      String(!fitting && Math.abs(scale - 1) < 0.01),
    );
    syncButtons();
  };

  let resizeObserver: ResizeObserver | null = null;

  const close = () => {
    if (signal.aborted) return;
    lifetime.abort();
    resizeObserver?.disconnect();
    svg.style.minWidth = prevMinWidth;
    svg.style.width = prevWidth;
    svg.style.height = prevHeight;
    svg.style.maxWidth = prevMaxWidth;
    placeholder.replaceWith(svg);
    if (dialog.open) dialog.close();
    dialog.remove();
    if (trigger.isConnected) trigger.focus({ preventScroll: true });
  };

  const act = (action: string) => {
    if (buttons[action]?.getAttribute("aria-disabled") === "true") return;
    switch (action) {
      case "close":
        close();
        return;
      case "left":
        view.scrollBy(-view.clientWidth / 2, 0);
        return;
      case "right":
        view.scrollBy(view.clientWidth / 2, 0);
        return;
      case "up":
        view.scrollBy(0, -view.clientHeight / 2);
        return;
      case "down":
        view.scrollBy(0, view.clientHeight / 2);
        return;
      default:
        break;
    }
    fitting = action === "fit";
    if (fitting) {
      applyZoom(fit, { u: 0.5, v: 0.5 });
    } else if (action === "actual") {
      applyZoom(1);
    } else {
      applyZoom(scale * (action === "in" ? ZOOM_STEP : 1 / ZOOM_STEP));
    }
  };

  for (const [action, btn] of Object.entries(buttons)) {
    btn.addEventListener("click", () => act(action), { signal });
  }

  const keyMap: Record<string, string> = {
    "+": "in",
    "-": "out",
    "0": "fit",
    "1": "actual",
    "=": "in",
    ArrowDown: "down",
    ArrowLeft: "left",
    ArrowRight: "right",
    ArrowUp: "up",
  };

  dialog.addEventListener(
    "keydown",
    (event) => {
      event.stopPropagation();
      const action = keyMap[event.key];
      if (
        !action ||
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        (event.shiftKey && event.key !== "+")
      ) {
        return;
      }
      event.preventDefault();
      act(action);
    },
    { signal },
  );

  dialog.addEventListener("close", close);
  window.addEventListener("beforeprint", close, { signal });
  window.addEventListener("pagehide", close, { signal });
  document.addEventListener("astro:before-swap", close, { signal });

  view.addEventListener("scroll", syncButtons, { passive: true, signal });
  view.addEventListener(
    "wheel",
    (event) => {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        event.shiftKey ||
        !event.deltaY ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      ) {
        return;
      }
      event.preventDefault();
      const unit =
        event.deltaMode === 1
          ? 16
          : event.deltaMode === 2
            ? view.clientHeight
            : 1;
      const turns = Math.max(-3, Math.min(3, (-event.deltaY * unit) / 100));
      fitting = false;
      applyZoom(
        scale * ZOOM_STEP ** turns,
        pointFraction(stage, { x: event.clientX, y: event.clientY }),
        { x: event.clientX, y: event.clientY },
      );
    },
    { passive: false, signal },
  );

  const resetGestures = bindViewerGestures(view, signal, {
    doubleTap: (point) => {
      fitting = scale > fit * 1.01;
      applyZoom(
        fitting ? fit : Math.max(1, readable, scale * 2),
        pointFraction(stage, point),
        point,
      );
    },
    pinch: (origin, factor, point) => {
      fitting = false;
      applyZoom(origin.scale * factor, origin.fixed, point);
    },
    start: (point) => ({ fixed: pointFraction(stage, point), scale }),
  });

  applyZoom(
    fitting ? fit : Math.max(1, readable),
    fitting ? { u: 0.5, v: 0.5 } : initialFocus,
  );

  if (typeof ResizeObserver === "function") {
    resizeObserver = new ResizeObserver(() => {
      const box = view.getBoundingClientRect();
      if (
        previousBox.width === box.width &&
        previousBox.height === box.height
      ) {
        return;
      }
      previousBox = box;
      resetGestures();
      fit = fitScale(box);
      applyZoom(fitting ? fit : scale);
    });
    resizeObserver.observe(view, { box: "border-box" });
  }
}

/**
 * Attach a Full view zoom trigger and click-to-zoom handler to a rendered Mermaid `<pre>`.
 */
export function attachMermaidZoom(preNode: HTMLElement): void {
  if (enhancedNodes.has(preNode)) return;
  const svg = preNode.querySelector("svg");
  if (!svg || !getSvgDimensions(svg)) return;
  enhancedNodes.add(preNode);

  // Wrap <pre class="mermaid"> in a <figure class="mermaid-figure"> so the Full view
  // trigger stays pinned to the column edge even while the diagram scrolls horizontally.
  let figure = preNode.parentElement;
  if (!figure || !figure.classList.contains("mermaid-figure")) {
    figure = document.createElement("figure");
    figure.className = "mermaid-figure";
    preNode.replaceWith(figure);
    figure.append(preNode);
  }

  const title = getDiagramTitle(preNode, svg);
  let toolbar = figure.querySelector<HTMLElement>(":scope > .mermaid-toolbar");
  let trigger = toolbar?.querySelector<HTMLButtonElement>(".mermaid-open-btn");
  if (!toolbar || !trigger) {
    toolbar = document.createElement("div");
    toolbar.className = "mermaid-toolbar";
    toolbar.dataset.pagefindIgnore = "all";

    trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "mermaid-open-btn";
    trigger.setAttribute("aria-haspopup", "dialog");
    trigger.innerHTML = `${svgIcon("M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5")}<span>Full view</span>`;

    toolbar.append(trigger);
    figure.append(toolbar);
  }
  trigger.disabled = false;
  trigger.setAttribute("aria-label", `Full view: ${title}`);

  const openFromEvent = (focus: Fraction) => {
    const currentSvg = preNode.querySelector("svg");
    if (!currentSvg) return;
    const isCropped = preNode.scrollWidth > preNode.clientWidth + 2;
    openMermaidViewer(preNode, currentSvg, trigger, focus, isCropped);
  };

  trigger.addEventListener("click", () => {
    const u =
      preNode.scrollWidth > 0
        ? (preNode.scrollLeft + preNode.clientWidth / 2) / preNode.scrollWidth
        : 0.5;
    openFromEvent({ u, v: 0.5 });
  });

  preNode.addEventListener("click", (event) => {
    if (
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      !window.getSelection()?.isCollapsed
    ) {
      return;
    }
    if (event.target instanceof Element && event.target.closest("a, button")) {
      return;
    }
    const currentSvg = preNode.querySelector("svg");
    if (!currentSvg) return;
    openFromEvent(
      pointFraction(currentSvg, { x: event.clientX, y: event.clientY }),
    );
  });
}
