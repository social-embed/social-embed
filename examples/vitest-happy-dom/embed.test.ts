import { convertUrlToEmbedUrl } from "@social-embed/lib";
import "@social-embed/wc";
import { afterEach, expect, test } from "vitest";

afterEach(() => {
  document.body.innerHTML = "";
});

test("renders <o-embed> in happy-dom (iframe loading disabled by default)", async () => {
  expect(
    convertUrlToEmbedUrl("https://vimeo.com/123456789/0a1b2c3d4e?share=copy"),
  ).toBe("https://player.vimeo.com/video/123456789?h=0a1b2c3d4e");

  // happy-dom disables iframe page loading by default and logs NotSupportedError
  // through its page console whenever a connected <iframe> has a src attribute.
  const el = document.createElement("o-embed");
  el.setAttribute("url", "https://youtu.be/Bd8_vO5zrjo");
  document.body.append(el);
  await el.updateComplete;

  const iframe = el.shadowRoot?.querySelector("iframe");
  expect(iframe?.getAttribute("src")).toBe(
    "https://www.youtube.com/embed/Bd8_vO5zrjo",
  );
});
