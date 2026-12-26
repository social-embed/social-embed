import { convertUrlToEmbedUrl, defaultRegistry } from "@social-embed/lib";
import { defaultRegistry as wcDefaultRegistry } from "@social-embed/wc";
import { afterEach, expect, test } from "vitest";

const customName = "ExampleVitestJsdom";

afterEach(() => {
  defaultRegistry.unregister(customName);
  document.body.innerHTML = "";
});

test("converts URLs and shares defaultRegistry singleton with <o-embed>", async () => {
  expect(convertUrlToEmbedUrl("https://youtu.be/Bd8_vO5zrjo")).toBe(
    "https://www.youtube.com/embed/Bd8_vO5zrjo",
  );
  expect(wcDefaultRegistry).toBe(defaultRegistry);

  defaultRegistry.register({
    canParseUrl: (url) => url.startsWith("https://example-media.test/"),
    getEmbedUrlFromId: (id) => `https://example-media.test/embed/${id}`,
    getIdFromUrl: (url) => url.split("/").pop() ?? "",
    name: customName,
  });

  const el = document.createElement("o-embed");
  el.url = "https://example-media.test/video/abc123";
  document.body.append(el);
  await el.updateComplete;

  const iframe = el.shadowRoot?.querySelector("iframe");
  expect(iframe?.getAttribute("src")).toBe(
    "https://example-media.test/embed/abc123",
  );
  expect(iframe?.hasAttribute("sandbox")).toBe(false);
  expect(iframe?.hasAttribute("allowfullscreen")).toBe(true);
});
