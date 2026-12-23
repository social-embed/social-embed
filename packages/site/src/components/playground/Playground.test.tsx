import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Playground } from "./Playground";
import { getPresetById } from "./presets";

vi.mock("./CodeEditor", () => ({
  CodeEditor: ({
    value,
    onChange,
  }: {
    value: string;
    onChange: (next: string) => void;
  }) => (
    <textarea
      aria-label="HTML code editor"
      onChange={(e) => onChange(e.target.value)}
      value={value}
    />
  ),
}));

vi.mock("../../lib/playgroundState", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("../../lib/playgroundState")>();
  return {
    ...actual,
    getStateFromUrl: () => ({ ...actual.DEFAULT_STATE }),
    updateUrlWithState: vi.fn(),
  };
});

let root: Root | null = null;
let container: HTMLElement | null = null;

function renderPlayground() {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root?.render(<Playground />);
  });
}

function getElements() {
  const presetSelect = container?.querySelector(
    "#wc-playground-preset",
  ) as HTMLSelectElement | null;
  const cdnSelect = container?.querySelector(
    'select[aria-label="CDN source"]',
  ) as HTMLSelectElement | null;
  const editor = container?.querySelector(
    'textarea[aria-label="HTML code editor"]',
  ) as HTMLTextAreaElement | null;
  const iframe = container?.querySelector(
    'iframe[title="Preview"]',
  ) as HTMLIFrameElement | null;
  const reroll = container?.querySelector(
    'button[title="Reroll"]',
  ) as HTMLButtonElement | null;

  if (!presetSelect || !cdnSelect || !editor || !iframe || !reroll) {
    throw new Error("Expected playground controls and preview iframe");
  }

  return { cdnSelect, editor, iframe, presetSelect, reroll };
}

function fireIframeLoad(iframe: HTMLIFrameElement) {
  act(() => {
    iframe.dispatchEvent(new Event("load"));
  });
}

function selectValue(el: HTMLSelectElement, value: string) {
  act(() => {
    el.value = value;
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function setEditorValue(editor: HTMLTextAreaElement, value: string) {
  const descriptor = Object.getOwnPropertyDescriptor(
    window.HTMLTextAreaElement.prototype,
    "value",
  );
  act(() => {
    descriptor?.set?.call(editor, value);
    editor.dispatchEvent(new Event("input", { bubbles: true }));
    editor.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("Playground preview synchronization", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    document.documentElement.dataset.theme = "dark";
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        addEventListener: vi.fn(),
        addListener: vi.fn(),
        dispatchEvent: vi.fn(),
        matches: query.includes("min-width"),
        media: query,
        onchange: null,
        removeEventListener: vi.fn(),
        removeListener: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    if (root) {
      act(() => {
        root?.unmount();
      });
    }
    container?.remove();
    root = null;
    container = null;
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("updates preview srcdoc when switching preset right after a pool-size-1 reroll", () => {
    renderPlayground();
    const { presetSelect, reroll, iframe } = getElements();

    selectValue(presetSelect, "loom");
    fireIframeLoad(iframe);
    expect(iframe.srcdoc).toContain("Loom Video");

    act(() => {
      reroll.click();
    });

    selectValue(presetSelect, "wistia");
    expect(iframe.srcdoc).toContain("Wistia Video");
    expect(iframe.srcdoc).toContain("wistia.com/medias/26sk4lmiix");
  });

  it("updates preview srcdoc when rerolling immediately after switching presets", () => {
    renderPlayground();
    const { presetSelect, reroll, editor, iframe } = getElements();
    fireIframeLoad(iframe);

    selectValue(presetSelect, "multiple");
    // Click reroll immediately before the new preset's iframe finishes loading.
    act(() => {
      reroll.click();
    });

    expect(iframe.srcdoc).toContain("Multiple Embeds");
    const editorUrls = [...editor.value.matchAll(/url="([^"]+)"/g)].map(
      (m) => m[1],
    );
    expect(editorUrls).toHaveLength(2);
    for (const url of editorUrls) {
      expect(iframe.srcdoc).toContain(url);
    }
  });

  it("keeps the rerolled URL when toggling theme or switching CDN source", async () => {
    renderPlayground();
    const { editor, reroll, cdnSelect, iframe } = getElements();
    const initialUrl = "https://www.youtube.com/watch?v=EJxwWpaGoJs";
    fireIframeLoad(iframe);

    const postMessageSpy = vi.fn();
    Object.defineProperty(iframe, "contentWindow", {
      configurable: true,
      value: { postMessage: postMessageSpy },
    });

    act(() => {
      reroll.click();
    });
    const rerolledUrl = editor.value.match(/url="([^"]+)"/)?.[1];
    expect(rerolledUrl).toBeDefined();
    expect(rerolledUrl).not.toBe(initialUrl);
    expect(postMessageSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        attribute: "url",
        type: "social-embed:updateAttribute",
        value: rerolledUrl,
      }),
      "*",
    );

    // Theme toggle triggers a srcdoc reload — must keep the rerolled URL.
    await act(async () => {
      document.documentElement.dataset.theme = "light";
      await Promise.resolve();
    });
    expect(iframe.srcdoc).toContain(rerolledUrl);
    expect(iframe.srcdoc).not.toContain(initialUrl);

    // CDN switch triggers a srcdoc reload — must keep the rerolled URL.
    selectValue(cdnSelect, "esm-sh");
    expect(iframe.srcdoc).toContain("https://esm.sh/@social-embed/wc");
    expect(iframe.srcdoc).toContain(rerolledUrl);
    expect(iframe.srcdoc).not.toContain(initialUrl);
  });

  it("reloads the iframe when manually reverting a reactively rerolled URL back to the original", () => {
    renderPlayground();
    const { editor, reroll } = getElements();
    const initialIframe = getElements().iframe;
    const defaultCode = getPresetById("youtube")?.code ?? "";
    fireIframeLoad(initialIframe);

    const postMessageSpy = vi.fn();
    Object.defineProperty(initialIframe, "contentWindow", {
      configurable: true,
      value: { postMessage: postMessageSpy },
    });

    act(() => {
      reroll.click();
    });
    expect(postMessageSpy).toHaveBeenCalledTimes(1);

    setEditorValue(editor, defaultCode);
    act(() => {
      vi.advanceTimersByTime(500);
    });

    const reloadedIframe = getElements().iframe;
    expect(reloadedIframe).not.toBe(initialIframe);
    expect(reloadedIframe.srcdoc).toContain(
      "https://www.youtube.com/watch?v=EJxwWpaGoJs",
    );
  });
});
