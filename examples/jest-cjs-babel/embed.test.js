const { convertUrlToEmbedUrl, defaultRegistry } = require("@social-embed/lib");
const { defaultRegistry: wcDefaultRegistry } = require("@social-embed/wc");

test("transforms pure-ESM @social-embed/* and lit via babel-jest without flags", async () => {
  expect(convertUrlToEmbedUrl("https://youtu.be/Bd8_vO5zrjo")).toBe(
    "https://www.youtube.com/embed/Bd8_vO5zrjo",
  );
  expect(wcDefaultRegistry).toBe(defaultRegistry);

  const el = document.createElement("o-embed");
  el.setAttribute("url", "https://www.dailymotion.com/video/x8wipy8");
  document.body.appendChild(el);
  await el.updateComplete;

  const iframe = el.shadowRoot?.querySelector("iframe");
  expect(iframe?.getAttribute("src")).toBe(
    "https://www.dailymotion.com/embed/video/x8wipy8",
  );
  expect(iframe?.getAttribute("allow")).toBe(
    "autoplay; fullscreen; picture-in-picture",
  );
});
