const { convertUrlToEmbedUrl, defaultRegistry } = require("@social-embed/lib");
const { defaultRegistry: wcDefaultRegistry } = require("@social-embed/wc");

test("loads pure-ESM @social-embed/lib and @social-embed/wc via require(esm)", async () => {
  expect(convertUrlToEmbedUrl("https://youtu.be/Bd8_vO5zrjo")).toBe(
    "https://www.youtube.com/embed/Bd8_vO5zrjo",
  );
  expect(wcDefaultRegistry).toBe(defaultRegistry);

  const el = document.createElement("o-embed");
  el.setAttribute(
    "url",
    "https://open.spotify.com/track/7Ca8EuTCyU3pjJR4TNOXqs",
  );
  document.body.appendChild(el);
  await el.updateComplete;

  const iframe = el.shadowRoot?.querySelector("iframe");
  expect(iframe?.getAttribute("src")).toBe(
    "https://open.spotify.com/embed/track/7Ca8EuTCyU3pjJR4TNOXqs",
  );
  expect(iframe?.getAttribute("height")).toBe("352");
});
