import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, test, vi } from "vitest";
import { getProviderFilterOptions, type ProviderFilter } from "./constants";
import { ProviderSelector } from "./ProviderSelector";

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
  value?: ProviderFilter;
  onChange?: (value: ProviderFilter) => void;
  className?: string;
  disabled?: boolean;
}

function renderSelector(props: RenderProps = {}) {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);

  const defaultProps = {
    onChange: vi.fn(),
    value: "all" as const,
    ...props,
  };

  act(() => {
    root?.render(<ProviderSelector {...defaultProps} />);
  });

  const wrapper = container.querySelector("div");
  const select = container.querySelector("select");
  if (!wrapper || !select) {
    throw new Error("Expected wrapper div and select element");
  }
  return { select, wrapper };
}

describe("ProviderSelector", () => {
  describe("rendering", () => {
    test("renders with default value", () => {
      const { select } = renderSelector({ value: "all" });
      expect(select.value).toBe("all");
    });

    test("renders all provider options", () => {
      const { select } = renderSelector();
      const options = getProviderFilterOptions();

      expect(select.options.length).toBe(options.length);

      for (const provider of options) {
        const option = select.querySelector(`option[value="${provider}"]`);
        expect(option).toBeTruthy();
      }
    });

    test("reflects the current value", () => {
      const { select } = renderSelector({ value: "spotify-track" });
      expect(select.value).toBe("spotify-track");
    });

    test("shows clean provider names without emoji prefixes for keyboard type-ahead", () => {
      const { select } = renderSelector();
      const youtubeOption = select.querySelector('option[value="youtube"]');
      expect(youtubeOption?.textContent).toBe("YouTube");
    });
  });

  describe("interaction", () => {
    test("calls onChange when selection changes", () => {
      const onChange = vi.fn();
      const { select } = renderSelector({ onChange, value: "all" });

      act(() => {
        select.value = "youtube";
        select.dispatchEvent(new Event("change", { bubbles: true }));
      });

      expect(onChange).toHaveBeenCalledWith("youtube");
    });
  });

  describe("disabled state", () => {
    test("can be disabled", () => {
      const { select } = renderSelector({ disabled: true });
      expect(select.disabled).toBe(true);
    });

    test("is not disabled by default", () => {
      const { select } = renderSelector();
      expect(select.disabled).toBe(false);
    });
  });

  describe("styling", () => {
    test("applies custom className", () => {
      const { wrapper } = renderSelector({ className: "custom-class" });
      expect(wrapper.className).toContain("custom-class");
    });

    test("has aria-label for accessibility", () => {
      const { select } = renderSelector();
      expect(select.getAttribute("aria-label")).toBe("Select provider filter");
    });

    test("uses appearance-none with a centered decorative chevron", () => {
      const { select, wrapper } = renderSelector();
      expect(select.className).toContain("appearance-none");
      expect(wrapper.className).toContain("relative");
      expect(wrapper.className).toContain("inline-flex");
      expect(wrapper.className).toContain("items-center");
      const chevron = wrapper.querySelector('svg[aria-hidden="true"]');
      expect(chevron).toBeTruthy();
    });
  });
});
