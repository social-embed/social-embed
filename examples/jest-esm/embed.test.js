import { convertUrlToEmbedUrl, defaultRegistry } from "@social-embed/lib";
import { defaultRegistry as wcDefaultRegistry } from "@social-embed/wc";

test("loads pure-ESM @social-embed/lib and @social-embed/wc in Jest ESM", async () => {
  expect(convertUrlToEmbedUrl("https://youtu.be/Bd8_vO5zrjo")).toBe(
    "https://www.youtube.com/embed/Bd8_vO5zrjo",
  );
  expect(wcDefaultRegistry).toBe(defaultRegistry);

  const el = document.createElement("o-embed");
  el.setAttribute("url", "https://vimeo.com/123456789/0a1b2c3d4e");
  document.body.appendChild(el);
  await el.updateComplete;

  expect(el.shadowRoot?.querySelector("iframe")?.getAttribute("src")).toBe(
    "https://player.vimeo.com/video/123456789?h=0a1b2c3d4e",
  );
});
