import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { ProviderFilter } from "./constants";
import { LibPlayground } from "./LibPlayground";
import { updateLibUrlWithState } from "./libPlaygroundState";

// Mock the URL state functions
vi.mock("./libPlaygroundState", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./libPlaygroundState")>();
  return {
    ...actual,
    getLibStateFromUrl: () => actual.DEFAULT_STATE,
    updateLibUrlWithState: vi.fn(),
  };
});

let root: Root | null = null;
let container: HTMLElement | null = null;

beforeEach(() => {
  vi.mocked(updateLibUrlWithState).mockClear();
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
});

interface RenderProps {
  mode?: "mini" | "full";
  showHeader?: boolean;
  initialUrl?: string;
  initialProvider?: ProviderFilter;
  className?: string;
}

function renderPlayground(props: RenderProps = {}) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root?.render(<LibPlayground {...props} />);
  });

  return { container };
}

describe("LibPlayground", () => {
  describe("rendering", () => {
    test("renders in full mode by default", () => {
      renderPlayground();

      // Should have provider selector
      const select = container?.querySelector("select");
      expect(select).toBeTruthy();

      // Should have lib source picker (fieldset)
      const fieldset = container?.querySelector("fieldset");
      expect(fieldset).toBeTruthy();

      // Should have URL input
      const input = container?.querySelector('input[aria-label="URL input"]');
      expect(input).toBeTruthy();
    });

    test("renders in mini mode", () => {
      renderPlayground({ mode: "mini" });

      // Should NOT have provider selector in mini mode
      const select = container?.querySelector("select");
      expect(select).toBeNull();

      // Should NOT have lib source picker in mini mode
      const fieldset = container?.querySelector("fieldset");
      expect(fieldset).toBeNull();

      // Should have URL input
      const input = container?.querySelector('input[aria-label="URL input"]');
      expect(input).toBeTruthy();
    });

    test("uses initial URL when provided", () => {
      renderPlayground({
        initialUrl: "https://youtube.com/watch?v=test123",
      });

      const input = container?.querySelector(
        'input[aria-label="URL input"]',
      ) as HTMLInputElement;
      expect(input?.value).toBe("https://youtube.com/watch?v=test123");
    });
  });

  describe("URL transformation", () => {
    test("shows placeholder when URL is empty", async () => {
      renderPlayground({ initialUrl: "" });

      // Wait for state update
      await act(async () => {
        await new Promise((r) => setTimeout(r, 10));
      });

      // The placeholder is in the OutputDisplay's dashed border div
      const dashedBorder = container?.querySelector(".border-dashed");
      expect(dashedBorder?.textContent).toContain("Enter a URL");
    });

    test("transforms YouTube URL and shows output", async () => {
      renderPlayground({
        initialUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      });

      // Wait for transformation
      await act(async () => {
        await new Promise((r) => setTimeout(r, 50));
      });

      const outputDisplay = container?.querySelector(
        '[data-testid="output-display"]',
      );
      expect(outputDisplay?.textContent).toContain("YouTube");
      expect(outputDisplay?.textContent).toContain("dQw4w9WgXcQ");
      expect(outputDisplay?.textContent).toContain("/embed/");
    });

    test("shows error for invalid URL", async () => {
      renderPlayground({ initialUrl: "https://unknown-site.com/video" });

      // Wait for transformation
      await act(async () => {
        await new Promise((r) => setTimeout(r, 50));
      });

      const alert = container?.querySelector('[role="alert"]');
      expect(alert).toBeTruthy();
      expect(alert?.textContent).toContain("Could not parse");
    });

    test("recognizes EdPuzzle, spotify: URIs, and dai.ly URLs via real library provider", () => {
      renderPlayground({
        initialUrl: "https://edpuzzle.com/media/614e043c70f76141bae09d68",
      });
      let outputDisplay = container?.querySelector(
        '[data-testid="output-display"]',
      );
      expect(outputDisplay?.textContent).toContain("EdPuzzle");
      expect(outputDisplay?.textContent).toContain("614e043c70f76141bae09d68");

      act(() => {
        root?.unmount();
      });
      container?.remove();
      renderPlayground({
        initialUrl: "spotify:album:1DFixLWuPkv3KT3TnV35m3",
      });
      outputDisplay = container?.querySelector(
        '[data-testid="output-display"]',
      );
      expect(outputDisplay?.textContent).toContain("Spotify Album");
      expect(outputDisplay?.textContent).toContain("1DFixLWuPkv3KT3TnV35m3");
    });
  });

  describe("components integration", () => {
    test("has reroll button in full mode", () => {
      renderPlayground({ mode: "full" });

      // RerollButton has title="Reroll" (hardcoded in the component)
      const rerollButton = container?.querySelector('button[title="Reroll"]');
      expect(rerollButton).toBeTruthy();
    });

    test("has reroll button in mini mode", () => {
      renderPlayground({ mode: "mini" });

      const rerollButton = container?.querySelector('button[title="Reroll"]');
      expect(rerollButton).toBeTruthy();
    });
  });

  describe("styling", () => {
    test("applies custom className", () => {
      renderPlayground({ className: "custom-class" });

      const wrapper = container?.querySelector(".custom-class");
      expect(wrapper).toBeTruthy();
    });
  });

  describe("state sync and reroll", () => {
    test("syncs URL state immediately without waiting for a debounce", () => {
      renderPlayground({
        initialProvider: "youtube",
        initialUrl: "https://www.youtube.com/watch?v=EJxwWpaGoJs",
      });
      const mockUpdate = vi.mocked(updateLibUrlWithState);
      mockUpdate.mockClear();

      const select = container?.querySelector("select") as HTMLSelectElement;
      act(() => {
        select.value = "vimeo";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      expect(mockUpdate).toHaveBeenCalledTimes(1);
      expect(mockUpdate).toHaveBeenLastCalledWith(
        expect.objectContaining({ providerFilter: "vimeo" }),
      );

      const rerollButton = container?.querySelector(
        'button[title="Reroll"]',
      ) as HTMLButtonElement;
      act(() => {
        rerollButton.click();
      });
      expect(mockUpdate).toHaveBeenCalledTimes(2);
    });

    test("rerolling on a multi-URL provider changes the URL", () => {
      const initialUrl = "https://www.youtube.com/watch?v=EJxwWpaGoJs";
      renderPlayground({
        initialProvider: "youtube",
        initialUrl,
      });

      const rerollButton = container?.querySelector(
        'button[title="Reroll"]',
      ) as HTMLButtonElement;
      act(() => {
        rerollButton.click();
      });

      const input = container?.querySelector(
        'input[aria-label="URL input"]',
      ) as HTMLInputElement;
      expect(input.value).not.toBe(initialUrl);
    });

    test("resets provider filter when pasting a URL from another provider and keeps it when matching", () => {
      renderPlayground({
        initialProvider: "spotify-track",
        initialUrl: "https://open.spotify.com/track/7Ca8EuTCyU3pjJR4TNOXqs",
      });

      const select = container?.querySelector("select") as HTMLSelectElement;
      const input = container?.querySelector(
        'input[aria-label="URL input"]',
      ) as HTMLInputElement;
      const descriptor = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        "value",
      );

      act(() => {
        descriptor?.set?.call(
          input,
          "https://www.youtube.com/watch?v=9bZkp7q19f0",
        );
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      expect(select.value).toBe("all");

      act(() => {
        select.value = "youtube";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });
      act(() => {
        descriptor?.set?.call(
          input,
          "https://www.youtube.com/watch?v=EJxwWpaGoJs",
        );
        input.dispatchEvent(new Event("input", { bubbles: true }));
      });
      expect(select.value).toBe("youtube");
    });

    test("renders an Open link in mini mode with showHeader that encodes the current state", () => {
      renderPlayground({ mode: "mini", showHeader: true });

      const openLink = container?.querySelector(
        'a[aria-label="Open full library playground"]',
      ) as HTMLAnchorElement | null;
      expect(openLink?.getAttribute("href")).toBe("/lib/playground/");

      const rerollButton = container?.querySelector(
        'button[title="Reroll"]',
      ) as HTMLButtonElement;
      act(() => {
        rerollButton.click();
      });

      expect(openLink?.getAttribute("href")).toContain(
        "/lib/playground/?state=",
      );
    });
  });
});
