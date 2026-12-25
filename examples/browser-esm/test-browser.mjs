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
    <script type="module">
      import { defaultRegistry } from "/OEmbedElement.standalone.js";
      defaultRegistry.register({
        name: "StandaloneCustom",
        canParseUrl: (url) => url.startsWith("https://standalone-custom.test/"),
        getIdFromUrl: (url) => url.split("/").pop() || "",
        getEmbedUrlFromId: (id) => "https://standalone-custom.test/embed/" + id,
      });
      const el = document.createElement("o-embed");
      el.id = "custom";
      el.setAttribute("url", "https://standalone-custom.test/v/99");
      document.body.append(el);
    </script>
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

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto(`http://127.0.0.1:${port}/`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(() => {
    const ids = ["yt", "sp", "vm", "dm", "custom"];
    return ids.every((id) =>
      document.getElementById(id)?.shadowRoot?.querySelector("iframe"),
    );
  });

  const result = await page.evaluate(() => {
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

  assert.equal(errors.length, 0, `page errors: ${errors.join("; ")}`);
  assert.equal(result.yt.src, "https://www.youtube.com/embed/Bd8_vO5zrjo");
  assert.equal(result.sp.width, "100%");
  assert.equal(result.sp.height, "352");
  assert.ok(Math.abs(result.sp.rectHeight - 352) <= 1);
  assert.equal(
    result.vm.src,
    "https://player.vimeo.com/video/123456789?h=0a1b2c3d4e",
  );
  assert.equal(result.dm.allow, "autoplay; fullscreen; picture-in-picture");
  assert.equal(result.custom.src, "https://standalone-custom.test/embed/99");
  assert.equal(result.custom.sandbox, false);
  assert.equal(result.custom.allowfullscreen, true);

  console.log("browser-esm standalone bundle ok");
} finally {
  await browser.close();
  server.close();
}
