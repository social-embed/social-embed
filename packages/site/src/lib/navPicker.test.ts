import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { initNavPickers } from "./navPicker";

function renderPickers(): string {
  return `
    <details id="picker-wc" class="nav-picker" data-nav-picker>
      <summary id="summary-wc">wc</summary>
      <div class="nav-picker-panel" data-picker-panel>
        <div class="nav-picker-title"><span>Web Component</span></div>
        <a id="wc-overview" href="/wc/" data-picker-option>Overview</a>
        <a id="wc-examples" href="/wc/providers/youtube/" data-picker-option>Examples</a>
        <a id="wc-playground" href="/wc/playground/" data-picker-option>Playground</a>
      </div>
    </details>
    <details id="picker-lib" class="nav-picker" data-nav-picker>
      <summary id="summary-lib">lib</summary>
      <div class="nav-picker-panel" data-picker-panel>
        <div class="nav-picker-title"><span>Library</span></div>
        <a id="lib-overview" href="/lib/" data-picker-option>Overview</a>
        <a id="lib-examples" href="/lib/examples/" data-picker-option>Examples</a>
      </div>
    </details>
    <button id="outside-btn" type="button">Outside</button>
  `;
}

describe("initNavPickers", () => {
  let cleanup: (() => void) | undefined;

  beforeEach(() => {
    document.body.innerHTML = renderPickers();
    cleanup = initNavPickers(document);
  });

  afterEach(() => {
    cleanup?.();
    document.body.innerHTML = "";
  });

  it("closes sibling picker when opening another picker", () => {
    const wc = document.getElementById("picker-wc") as HTMLDetailsElement;
    const lib = document.getElementById("picker-lib") as HTMLDetailsElement;

    wc.open = true;
    wc.dispatchEvent(new Event("toggle"));
    expect(wc.open).toBe(true);

    lib.open = true;
    lib.dispatchEvent(new Event("toggle"));
    expect(lib.open).toBe(true);
    expect(wc.open).toBe(false);
  });

  it("closes on Escape and returns focus to summary", () => {
    const wc = document.getElementById("picker-wc") as HTMLDetailsElement;
    const summary = document.getElementById("summary-wc") as HTMLElement;
    const link = document.getElementById("wc-examples") as HTMLAnchorElement;

    wc.open = true;
    wc.dispatchEvent(new Event("toggle"));
    link.focus();

    link.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: "Escape",
      }),
    );
    expect(wc.open).toBe(false);
    expect(document.activeElement).toBe(summary);
  });

  it("closes on outside click", () => {
    const wc = document.getElementById("picker-wc") as HTMLDetailsElement;
    const outside = document.getElementById("outside-btn") as HTMLButtonElement;

    wc.open = true;
    wc.dispatchEvent(new Event("toggle"));
    outside.click();

    expect(wc.open).toBe(false);
  });

  it("cycles focus with ArrowDown, ArrowUp, Home, and End", () => {
    const wc = document.getElementById("picker-wc") as HTMLDetailsElement;
    const overview = document.getElementById(
      "wc-overview",
    ) as HTMLAnchorElement;
    const examples = document.getElementById(
      "wc-examples",
    ) as HTMLAnchorElement;
    const playground = document.getElementById(
      "wc-playground",
    ) as HTMLAnchorElement;

    wc.open = true;
    wc.dispatchEvent(new Event("toggle"));
    overview.focus();

    overview.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: "ArrowDown",
      }),
    );
    expect(document.activeElement).toBe(examples);

    examples.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: "End",
      }),
    );
    expect(document.activeElement).toBe(playground);

    playground.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: "ArrowDown",
      }),
    );
    expect(document.activeElement).toBe(overview);

    overview.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: "ArrowUp",
      }),
    );
    expect(document.activeElement).toBe(playground);

    playground.dispatchEvent(
      new KeyboardEvent("keydown", {
        bubbles: true,
        cancelable: true,
        key: "Home",
      }),
    );
    expect(document.activeElement).toBe(overview);
  });
});
