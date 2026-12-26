import { convertUrlToEmbedUrl, defaultRegistry } from "@social-embed/lib";
import { defaultRegistry as wcDefaultRegistry } from "@social-embed/wc";
import { afterEach, expect, test } from "vitest";

const customName = "ExampleVitestJsdom";
const originalYouTube = defaultRegistry.getProviderByName("YouTube");

afterEach(() => {
  defaultRegistry.unregister(customName);
  if (originalYouTube) {
    defaultRegistry.register(originalYouTube);
  }
  document.body.innerHTML = "";
});

test("re-renders on late register, applies defaultDimensions, and reverts on unregister", async () => {
  expect(convertUrlToEmbedUrl("https://youtu.be/Bd8_vO5zrjo")).toBe(
    "https://www.youtube.com/embed/Bd8_vO5zrjo",
  );
  expect(wcDefaultRegistry).toBe(defaultRegistry);

  const el = document.createElement("o-embed");
  el.url = "https://example-media.test/video/abc123";
  document.body.append(el);
  await el.updateComplete;

  const fallback = el.shadowRoot?.querySelector("iframe");
  expect(fallback?.getAttribute("src")).toBe(
    "https://example-media.test/video/abc123",
  );
  expect(fallback?.hasAttribute("sandbox")).toBe(true);
  expect(fallback?.getAttribute("referrerpolicy")).toBe("no-referrer");
  expect(fallback?.hasAttribute("allowfullscreen")).toBe(false);

  defaultRegistry.register({
    canParseUrl: (url) => url.startsWith("https://example-media.test/"),
    defaultDimensions: { height: "360", width: "640" },
    getEmbedUrlFromId: (id) => `https://example-media.test/embed/${id}`,
    getIdFromUrl: (url) => url.match(/\/video\/([\w.-]+)/)?.[1] ?? "",
    name: customName,
  });
  await el.updateComplete;

  const iframe = el.shadowRoot?.querySelector("iframe");
  expect(iframe?.getAttribute("src")).toBe(
    "https://example-media.test/embed/abc123",
  );
  expect(iframe?.getAttribute("width")).toBe("640");
  expect(iframe?.getAttribute("height")).toBe("360");
  expect(iframe?.hasAttribute("sandbox")).toBe(false);
  expect(iframe?.hasAttribute("allowfullscreen")).toBe(true);

  expect(defaultRegistry.unregister(customName)).toBe(true);
  await el.updateComplete;

  const reverted = el.shadowRoot?.querySelector("iframe");
  expect(reverted?.getAttribute("src")).toBe(
    "https://example-media.test/video/abc123",
  );
  expect(reverted?.hasAttribute("sandbox")).toBe(true);
  expect(reverted?.getAttribute("referrerpolicy")).toBe("no-referrer");
  expect(reverted?.hasAttribute("allowfullscreen")).toBe(false);
});

test("overrides built-in YouTube provider while keeping template attributes", async () => {
  expect(originalYouTube).toBeDefined();
  if (!originalYouTube) return;

  defaultRegistry.register({
    ...originalYouTube,
    getEmbedUrlFromId: (id) =>
      `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
  });

  const el = document.createElement("o-embed");
  el.url = "https://youtu.be/Bd8_vO5zrjo";
  document.body.append(el);
  await el.updateComplete;

  const iframe = el.shadowRoot?.querySelector("iframe");
  expect(iframe?.getAttribute("src")).toBe(
    "https://www.youtube-nocookie.com/embed/Bd8_vO5zrjo?rel=0",
  );
  expect(iframe?.hasAttribute("allowfullscreen")).toBe(true);
  expect(iframe?.hasAttribute("allow")).toBe(false);
});
