import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { attachMermaidZoom } from "./mermaidViewer";

function makeMermaidPre(width = 800, height = 400): HTMLPreElement {
  const pre = document.createElement("pre");
  pre.className = "mermaid";
  pre.setAttribute("aria-label", "Pipeline diagram");

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  const title = document.createElementNS("http://www.w3.org/2000/svg", "title");
  title.textContent = "Embed pipeline";
  svg.append(title);
  const text = document.createElementNS("http://www.w3.org/2000/svg", "text");
  text.textContent = "Detect provider";
  svg.append(text);

  svg.getBoundingClientRect = () =>
    ({
      bottom: height,
      height,
      left: 0,
      right: width,
      toJSON: () => ({}),
      top: 0,
      width,
      x: 0,
      y: 0,
    }) as DOMRect;

  pre.append(svg);
  document.body.append(pre);
  return pre;
}

describe("attachMermaidZoom", () => {
  beforeEach(() => {
    document.body.innerHTML = "";
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
      configurable: true,
      value: function showModal(this: HTMLDialogElement) {
        this.open = true;
      },
      writable: true,
    });
    Object.defineProperty(HTMLDialogElement.prototype, "close", {
      configurable: true,
      value: function close(this: HTMLDialogElement) {
        this.open = false;
        this.dispatchEvent(new Event("close"));
      },
      writable: true,
    });
    HTMLElement.prototype.scrollBy = vi.fn();
    HTMLElement.prototype.scrollTo = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("wraps pre.mermaid in figure.mermaid-figure with a Full view trigger and ignores repeat calls", () => {
    const pre = makeMermaidPre();
    attachMermaidZoom(pre);
    attachMermaidZoom(pre);

    const figures = document.querySelectorAll("figure.mermaid-figure");
    expect(figures).toHaveLength(1);

    const toolbar = figures[0].querySelector<HTMLElement>(".mermaid-toolbar");
    expect(toolbar?.dataset.pagefindIgnore).toBe("all");

    const buttons = figures[0].querySelectorAll("button.mermaid-open-btn");
    expect(buttons).toHaveLength(1);
    expect(buttons[0].getAttribute("aria-haspopup")).toBe("dialog");
    expect(buttons[0].getAttribute("aria-label")).toBe(
      "Full view: Embed pipeline",
    );
  });

  it("opens viewer dialog, borrows live SVG, updates zoom output, and restores SVG on close", () => {
    const pre = makeMermaidPre(600, 300);
    const svg = pre.querySelector("svg");
    if (!svg) throw new Error("Expected SVG");

    attachMermaidZoom(pre);
    const trigger = document.querySelector<HTMLButtonElement>(
      "button.mermaid-open-btn",
    );
    if (!trigger) throw new Error("Expected trigger button");

    trigger.click();

    const dialog = document.querySelector<HTMLDialogElement>(
      "dialog.mermaid-viewer",
    );
    expect(dialog).not.toBeNull();
    expect(dialog?.open).toBe(true);

    const stage = dialog?.querySelector<HTMLElement>(".mermaid-viewer-stage");
    expect(stage?.contains(svg)).toBe(true);
    expect(pre.contains(svg)).toBe(false);

    const level = dialog?.querySelector<HTMLOutputElement>(
      ".mermaid-viewer-level",
    );
    const actualBtn = dialog?.querySelector<HTMLButtonElement>(
      'button[data-action="actual"]',
    );
    const zoomInBtn = dialog?.querySelector<HTMLButtonElement>(
      'button[data-action="in"]',
    );
    const zoomOutBtn = dialog?.querySelector<HTMLButtonElement>(
      'button[data-action="out"]',
    );
    const fitBtn = dialog?.querySelector<HTMLButtonElement>(
      'button[data-action="fit"]',
    );

    actualBtn?.click();
    expect(level?.value).toBe("100%");
    expect(actualBtn?.getAttribute("aria-pressed")).toBe("true");

    zoomInBtn?.click();
    expect(level?.value).toBe("125%");

    zoomOutBtn?.click();
    expect(level?.value).toBe("100%");

    fitBtn?.click();
    expect(fitBtn?.getAttribute("aria-pressed")).toBe("true");

    const closeBtn = dialog?.querySelector<HTMLButtonElement>(
      'button[data-action="close"]',
    );
    closeBtn?.click();

    expect(document.querySelector("dialog.mermaid-viewer")).toBeNull();
    expect(pre.contains(svg)).toBe(true);
    expect(document.activeElement).toBe(trigger);
  });
});
