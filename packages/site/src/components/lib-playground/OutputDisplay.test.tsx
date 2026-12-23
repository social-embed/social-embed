import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, test } from "vitest";
import { type LibOutput, OutputDisplay } from "./OutputDisplay";

let root: Root | null = null;
let container: HTMLElement | null = null;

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
  output: LibOutput | null;
  className?: string;
  compact?: boolean;
  importSpecifier?: string;
}

function renderDisplay(props: RenderProps) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  act(() => {
    root?.render(<OutputDisplay {...props} />);
  });

  return { container };
}

describe("OutputDisplay", () => {
  describe("empty state", () => {
    test("shows placeholder when output is null", () => {
      renderDisplay({ output: null });
      const placeholder = container?.querySelector("p");
      expect(placeholder?.textContent).toContain("Enter a URL");
    });

    test("shows placeholder with dashed border", () => {
      renderDisplay({ output: null });
      const wrapper = container?.querySelector("div > div");
      expect(wrapper?.className).toContain("border-dashed");
    });
  });

  describe("error state", () => {
    test("shows error when output is invalid", () => {
      const output: LibOutput = {
        embedUrl: null,
        error: "Invalid URL format",
        input: "not-a-url",
        isValid: false,
        provider: null,
        providerId: null,
      };
      renderDisplay({ output });

      const alert = container?.querySelector('[role="alert"]');
      expect(alert).toBeTruthy();
      expect(alert?.textContent).toContain("Could not parse URL");
      expect(alert?.textContent).toContain("Invalid URL format");
    });

    test("shows default error message when no error text provided", () => {
      const output: LibOutput = {
        embedUrl: null,
        input: "https://unknown.com/video",
        isValid: false,
        provider: null,
        providerId: null,
      };
      renderDisplay({ output });

      const alert = container?.querySelector('[role="alert"]');
      expect(alert?.textContent).toContain("No matching provider found");
    });
  });

  describe("success state", () => {
    const validOutput: LibOutput = {
      embedUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
      input: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      isValid: true,
      provider: "youtube",
      providerId: "dQw4w9WgXcQ",
    };

    test("displays provider name", () => {
      renderDisplay({ output: validOutput });
      const display = container?.querySelector(
        '[data-testid="output-display"]',
      );

      expect(display?.textContent).toContain("YouTube");
    });

    test("displays extracted ID", () => {
      renderDisplay({ output: validOutput });
      const display = container?.querySelector(
        '[data-testid="output-display"]',
      );

      expect(display?.textContent).toContain("dQw4w9WgXcQ");
    });

    test("displays embed URL", () => {
      renderDisplay({ output: validOutput });
      const display = container?.querySelector(
        '[data-testid="output-display"]',
      );

      expect(display?.textContent).toContain(
        "https://www.youtube.com/embed/dQw4w9WgXcQ",
      );
    });

    test("displays input URL in non-compact mode", () => {
      renderDisplay({ compact: false, output: validOutput });
      const display = container?.querySelector(
        '[data-testid="output-display"]',
      );

      expect(display?.textContent).toContain(
        "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      );
    });

    test("hides input URL in compact mode", () => {
      renderDisplay({ compact: true, output: validOutput });
      const display = container?.querySelector(
        '[data-testid="output-display"]',
      );

      // Should have embed URL but not the input URL with watch?v=
      expect(display?.textContent).toContain("/embed/");
      // Count occurrences of the base URL
      const text = display?.textContent || "";
      const matches = text.match(/youtube\.com/g) || [];
      // Should only have one occurrence (the embed URL), not the input
      expect(matches.length).toBe(1);
    });
  });

  describe("YouTube Shorts", () => {
    test("shows Shorts badge when isShorts is true", () => {
      const output: LibOutput = {
        embedUrl: "https://www.youtube.com/embed/abc123",
        input: "https://www.youtube.com/shorts/abc123",
        isShorts: true,
        isValid: true,
        provider: "youtube",
        providerId: "abc123",
      };
      renderDisplay({ output });

      const display = container?.querySelector(
        '[data-testid="output-display"]',
      );
      expect(display?.textContent).toContain("Shorts");
    });
  });

  describe("array IDs", () => {
    test("displays each array ID with comma separator", () => {
      const output: LibOutput = {
        embedUrl: "https://example.com/embed/123",
        input: "https://example.com/playlist/123",
        isValid: true,
        provider: "youtube",
        providerId: ["id1", "id2", "id3"],
      };
      renderDisplay({ output });

      const display = container?.querySelector(
        '[data-testid="output-display"]',
      );
      // Each ID should be present
      expect(display?.textContent).toContain("id1");
      expect(display?.textContent).toContain("id2");
      expect(display?.textContent).toContain("id3");
    });

    test("shows individual copy buttons for each array ID", () => {
      const output: LibOutput = {
        embedUrl: "https://example.com/embed/123",
        input: "https://example.com/playlist/123",
        isValid: true,
        provider: "youtube",
        providerId: ["id1", "id2"],
      };
      renderDisplay({ output });

      // Should have copy buttons for each ID (2) + Embed URL (1) = 3 total
      const copyButtons = container?.querySelectorAll(
        'button[aria-label^="Copy "]',
      );
      expect(copyButtons?.length).toBe(3);
    });

    test("single array ID uses regular OutputRow", () => {
      const output: LibOutput = {
        embedUrl: "https://example.com/embed/123",
        input: "https://example.com/playlist/123",
        isValid: true,
        provider: "youtube",
        providerId: ["single-id"],
      };
      renderDisplay({ output });

      // Single array ID should use regular row (2 copy buttons: ID + Embed URL)
      const copyButtons = container?.querySelectorAll(
        'button[aria-label^="Copy "]',
      );
      expect(copyButtons?.length).toBe(2);
    });
  });

  describe("styling", () => {
    test("applies custom className", () => {
      renderDisplay({ className: "custom-class", output: null });
      const wrapper = container?.querySelector(".custom-class");
      expect(wrapper).toBeTruthy();
    });
  });

  describe("copy buttons", () => {
    test("shows contextual copy buttons for ID and Embed URL", () => {
      const output: LibOutput = {
        embedUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
        input: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        isValid: true,
        provider: "youtube",
        providerId: "dQw4w9WgXcQ",
      };
      renderDisplay({ output });

      expect(
        container?.querySelector('button[aria-label="Copy ID"]'),
      ).toBeTruthy();
      expect(
        container?.querySelector('button[aria-label="Copy Embed URL"]'),
      ).toBeTruthy();
    });

    test("renders copyable import snippet when importSpecifier is provided", () => {
      const output: LibOutput = {
        embedUrl: "https://www.youtube.com/embed/dQw4w9WgXcQ",
        input: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        isValid: true,
        provider: "youtube",
        providerId: "dQw4w9WgXcQ",
      };
      renderDisplay({
        compact: false,
        importSpecifier: "https://esm.sh/@social-embed/lib",
        output,
      });

      const pre = container?.querySelector("pre");
      expect(pre?.textContent).toContain("https://esm.sh/@social-embed/lib");
      expect(
        container?.querySelector('button[aria-label="Copy usage snippet"]'),
      ).toBeTruthy();
    });

    test("syntax-highlights usage snippet tokens while preserving exact text", () => {
      const input = "https://www.dailymotion.com/video/x8wipy8";
      const importSpecifier = "@social-embed/lib";
      const expected = `import { convertUrlToEmbedUrl } from "${importSpecifier}";\n\nconst embedUrl = convertUrlToEmbedUrl(${JSON.stringify(input)});`;
      const output: LibOutput = {
        embedUrl: "https://www.dailymotion.com/embed/video/x8wipy8",
        input,
        isValid: true,
        provider: "dailymotion",
        providerId: "x8wipy8",
      };
      renderDisplay({
        compact: false,
        importSpecifier,
        output,
      });

      const pre = container?.querySelector("pre");
      expect(pre?.textContent).toBe(expected);

      const spans = [...(pre?.querySelectorAll("code span") ?? [])];
      const byText = (text: string) =>
        spans.filter((span) => span.textContent === text);

      expect(byText("import")[0]?.className).toContain("purple");
      expect(byText("from")[0]?.className).toContain("purple");
      expect(byText("const")[0]?.className).toContain("purple");
      expect(byText(`"${importSpecifier}"`)[0]?.className).toContain("yellow");
      expect(byText(JSON.stringify(input))[0]?.className).toContain("yellow");
      expect(byText("convertUrlToEmbedUrl")[0]?.className).toContain("blue");
    });
  });
});
