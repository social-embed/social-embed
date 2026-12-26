import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";

const standalonePath = path.resolve(
  "node_modules/@social-embed/wc/dist/OEmbedElement.standalone.js",
);
const bundle = readFileSync(standalonePath, "utf8");

const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <script type="module" src="/OEmbedElement.standalone.js"></script>
  </head>
  <body>
    <o-embed id="yt" url="https://youtu.be/Bd8_vO5zrjo"></o-embed>
    <o-embed id="sp" url="https://open.spotify.com/track/7Ca8EuTCyU3pjJR4TNOXqs"></o-embed>
    <o-embed id="vm" url="https://vimeo.com/123456789/0a1b2c3d4e?share=copy"></o-embed>
    <o-embed id="dm" url="https://www.dailymotion.com/video/x8wipy8"></o-embed>
    <o-embed id="custom" url="https://standalone-custom.test/v/99"></o-embed>
  </body>
</html>`;

const server = http.createServer((req, res) => {
  if (req.url === "/OEmbedElement.standalone.js") {
    res.writeHead(200, { "Content-Type": "text/javascript; charset=utf-8" });
    res.end(bundle);
    return;
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(html);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();

const EMBED_HOST_GLOBS = [
  "https://www.youtube.com/embed/**",
  "https://www.youtube-nocookie.com/embed/**",
  "https://player.vimeo.com/**",
  "https://open.spotify.com/embed/**",
  "https://www.dailymotion.com/embed/**",
  "https://standalone-custom.test/**",
];

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));

  for (const glob of EMBED_HOST_GLOBS) {
    await page.route(glob, (route) =>
      route.fulfill({
        body: "<!doctype html><title>Embed stub</title>",
        contentType: "text/html",
        status: 200,
      }),
    );
  }

  await page.goto(`http://127.0.0.1:${port}/`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(() => {
    const ids = ["yt", "sp", "vm", "dm", "custom"];
    return ids.every((id) =>
      document.getElementById(id)?.shadowRoot?.querySelector("iframe"),
    );
  });

  const initial = await page.evaluate(() => {
    const get = (id) => {
      const iframe = document
        .getElementById(id)
        .shadowRoot.querySelector("iframe");
      return {
        src: iframe.getAttribute("src"),
        width: iframe.getAttribute("width"),
        height: iframe.getAttribute("height"),
        allow: iframe.getAttribute("allow"),
        sandbox: iframe.hasAttribute("sandbox"),
        referrerpolicy: iframe.getAttribute("referrerpolicy"),
        allowfullscreen: iframe.hasAttribute("allowfullscreen"),
        rectHeight: iframe.getBoundingClientRect().height,
      };
    };
    return {
      yt: get("yt"),
      sp: get("sp"),
      vm: get("vm"),
      dm: get("dm"),
      custom: get("custom"),
    };
  });

  assert.equal(initial.yt.src, "https://www.youtube.com/embed/Bd8_vO5zrjo");
  assert.equal(initial.sp.width, "100%");
  assert.equal(initial.sp.height, "352");
  assert.ok(Math.abs(initial.sp.rectHeight - 352) <= 1);
  assert.equal(
    initial.vm.src,
    "https://player.vimeo.com/video/123456789?h=0a1b2c3d4e",
  );
  assert.equal(initial.dm.allow, "autoplay; fullscreen; picture-in-picture");
  assert.equal(initial.custom.src, "https://standalone-custom.test/v/99");
  assert.equal(initial.custom.sandbox, true);

  // Late register custom provider with defaultDimensions and override YouTube.
  await page.evaluate(async () => {
    const { defaultRegistry } = await import("/OEmbedElement.standalone.js");
    defaultRegistry.register({
      name: "StandaloneCustom",
      defaultDimensions: { width: "640", height: "360" },
      canParseUrl: (url) => url.startsWith("https://standalone-custom.test/"),
      getIdFromUrl: (url) => url.split("/").pop() || "",
      getEmbedUrlFromId: (id) => `https://standalone-custom.test/embed/${id}`,
    });
    const youtube = defaultRegistry.getProviderByName("YouTube");
    defaultRegistry.register({
      ...youtube,
      getEmbedUrlFromId: (id) =>
        `https://www.youtube-nocookie.com/embed/${id}?rel=0`,
    });
  });

  await page.waitForFunction(() => {
    const customSrc = document
      .getElementById("custom")
      ?.shadowRoot?.querySelector("iframe")
      ?.getAttribute("src");
    const ytSrc = document
      .getElementById("yt")
      ?.shadowRoot?.querySelector("iframe")
      ?.getAttribute("src");
    return (
      customSrc === "https://standalone-custom.test/embed/99" &&
      ytSrc === "https://www.youtube-nocookie.com/embed/Bd8_vO5zrjo?rel=0"
    );
  });

  const updated = await page.evaluate(() => {
    const get = (id) => {
      const iframe = document
        .getElementById(id)
        .shadowRoot.querySelector("iframe");
      return {
        src: iframe.getAttribute("src"),
        width: iframe.getAttribute("width"),
        height: iframe.getAttribute("height"),
        sandbox: iframe.hasAttribute("sandbox"),
        allow: iframe.getAttribute("allow"),
        allowfullscreen: iframe.hasAttribute("allowfullscreen"),
        rectWidth: iframe.getBoundingClientRect().width,
        rectHeight: iframe.getBoundingClientRect().height,
      };
    };
    return { custom: get("custom"), yt: get("yt") };
  });

  assert.equal(updated.custom.width, "640");
  assert.equal(updated.custom.height, "360");
  assert.equal(updated.custom.sandbox, false);
  assert.equal(updated.custom.allowfullscreen, true);
  assert.ok(Math.abs(updated.custom.rectWidth - 640) <= 1);
  assert.ok(Math.abs(updated.custom.rectHeight - 360) <= 1);
  assert.equal(updated.yt.allowfullscreen, true);
  assert.equal(updated.yt.allow, null);

  // Unregister reverts the mounted custom embed back to the sandboxed fallback.
  const removed = await page.evaluate(async () => {
    const { defaultRegistry } = await import("/OEmbedElement.standalone.js");
    return defaultRegistry.unregister("StandaloneCustom");
  });
  assert.equal(removed, true);

  await page.waitForFunction(() =>
    document
      .getElementById("custom")
      ?.shadowRoot?.querySelector("iframe")
      ?.hasAttribute("sandbox"),
  );
  const reverted = await page.evaluate(() => {
    const iframe = document
      .getElementById("custom")
      .shadowRoot.querySelector("iframe");
    return {
      src: iframe.getAttribute("src"),
      sandbox: iframe.hasAttribute("sandbox"),
      referrerpolicy: iframe.getAttribute("referrerpolicy"),
      allowfullscreen: iframe.hasAttribute("allowfullscreen"),
    };
  });

  assert.equal(reverted.src, "https://standalone-custom.test/v/99");
  assert.equal(reverted.sandbox, true);
  assert.equal(reverted.referrerpolicy, "no-referrer");
  assert.equal(reverted.allowfullscreen, false);
  assert.equal(errors.length, 0, `page errors: ${errors.join("; ")}`);

  console.log("browser-esm standalone bundle ok");
} finally {
  await browser.close();
  server.close();
}
