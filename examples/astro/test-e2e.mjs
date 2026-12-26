import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";

const distDir = path.resolve("dist");
const rawBase = process.env.EMBED_BASE ?? "/";
const trimmedBase = rawBase.replace(/^\/+|\/+$/g, "");
const mountPrefix =
  !trimmedBase || trimmedBase === "." ? "" : `/${trimmedBase}`;
const MIME_TYPES = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml",
};

const EMBED_HOST_GLOBS = [
  "https://www.youtube.com/embed/**",
  "https://www.youtube-nocookie.com/embed/**",
  "https://player.vimeo.com/**",
  "https://open.spotify.com/embed/**",
  "https://www.dailymotion.com/embed/**",
  "https://www.loom.com/embed/**",
  "https://edpuzzle.com/embed/**",
  "https://fast.wistia.net/**",
];

function collectStaticFiles(rootDir, basePrefix = "") {
  const files = new Map();
  const walk = (dir, prefix) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const fullPath = path.join(dir, entry.name);
      const urlPath = `${prefix}/${entry.name}`;
      if (entry.isDirectory()) {
        walk(fullPath, urlPath);
      } else if (entry.isFile()) {
        const asset = {
          body: readFileSync(fullPath),
          contentType:
            MIME_TYPES[path.extname(entry.name)] ?? "application/octet-stream",
        };
        files.set(urlPath, asset);
        if (entry.name === "index.html") {
          files.set(prefix ? `${prefix}/` : "/", asset);
          if (prefix) files.set(prefix, asset);
        }
      }
    }
  };
  walk(rootDir, basePrefix);
  return files;
}

const staticFiles = collectStaticFiles(distDir, mountPrefix);

const server = http.createServer((req, res) => {
  let pathname;
  try {
    pathname = decodeURIComponent((req.url ?? "/").split("?", 1)[0]);
  } catch {
    res.writeHead(400);
    res.end("Bad request");
    return;
  }
  const asset = staticFiles.get(pathname);
  if (!asset) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  res.writeHead(200, { "Content-Type": asset.contentType });
  res.end(asset.body);
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage({
    viewport: { height: 900, width: 1280 },
  });
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });

  for (const glob of EMBED_HOST_GLOBS) {
    await page.route(glob, (route) =>
      route.fulfill({
        body: "<!doctype html><title>Embed stub</title>",
        contentType: "text/html",
        status: 200,
      }),
    );
  }

  await page.goto(`http://127.0.0.1:${port}${mountPrefix}/`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(() =>
    Boolean(
      document.querySelector("#player")?.shadowRoot?.querySelector("iframe"),
    ),
  );

  // SSR + shared registry + guard-free instant <o-embed> with 16:9 Vimeo CSS.
  const initial = await page.evaluate(() => {
    const player = document.getElementById("player");
    const iframe = player.shadowRoot.querySelector("iframe");
    const r = iframe.getBoundingClientRect();
    return {
      activation: player.getAttribute("activation"),
      isLocked: player.matches(":state(locked)"),
      outlineStyle: getComputedStyle(player).outlineStyle,
      part: iframe.getAttribute("part"),
      pointerEvents: getComputedStyle(iframe).pointerEvents,
      sameRegistry:
        document.getElementById("registry-status")?.dataset.sameRegistry,
      size: `${Math.round(r.width)}x${Math.round(r.height)}`,
      ssr: document.getElementById("ssr-output")?.textContent,
    };
  });
  assert.equal(initial.sameRegistry, "true");
  assert.equal(initial.activation, null);
  assert.equal(initial.isLocked, false);
  assert.equal(initial.outlineStyle, "none");
  assert.equal(initial.part, "iframe");
  assert.equal(initial.pointerEvents, "auto");
  assert.equal(initial.size, "640x360");
  assert.ok(initial.ssr?.includes("player.vimeo.com/video/76979871"));

  // Random button swaps media URL.
  const urlBefore = await page.inputValue("#url-input");
  await page.click("#reroll-url");
  const urlAfter = await page.inputValue("#url-input");
  assert.notEqual(urlAfter, urlBefore);

  assert.equal(errors.length, 0, `browser errors: ${errors.join("; ")}`);
  console.log("astro example E2E ok");
} catch (error) {
  if (process.env.PW_ARTIFACT_DIR) {
    const { mkdirSync } = await import("node:fs");
    mkdirSync(process.env.PW_ARTIFACT_DIR, { recursive: true });
    await browser
      .contexts()[0]
      ?.pages()[0]
      ?.screenshot({
        fullPage: true,
        path: path.join(process.env.PW_ARTIFACT_DIR, "astro-failure.png"),
      })
      .catch(() => {});
  }
  throw error;
} finally {
  await browser.close();
  server.close();
}
