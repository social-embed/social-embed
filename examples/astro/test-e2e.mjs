import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";

const distDir = path.resolve("dist");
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

function collectJsFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectJsFiles(full));
    } else if (entry.name.endsWith(".js") || entry.name.endsWith(".mjs")) {
      files.push(full);
    }
  }
  return files;
}

// Verify Astro SSR emitted HTML with the converted Vimeo URL and no duplicate lit.
const indexHtml = readFileSync(path.join(distDir, "index.html"), "utf8");
assert.ok(
  indexHtml.includes("https://player.vimeo.com/video/76979871"),
  "SSR output should include converted Vimeo embed URL",
);
const litVersionMatches = collectJsFiles(distDir).reduce((count, file) => {
  const code = readFileSync(file, "utf8");
  const hits = code.match(/litElementVersions/g);
  return count + (hits ? hits.length : 0);
}, 0);
assert.equal(
  litVersionMatches,
  1,
  `Expected exactly 1 litElementVersions bundle marker, saw ${litVersionMatches}`,
);

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent((req.url ?? "/").split("?", 1)[0]);
  let filePath = path.resolve(distDir, `.${pathname}`);
  if (existsSync(filePath) && statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, "index.html");
  }
  if (!existsSync(filePath) || !statSync(filePath).isFile()) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  const ext = path.extname(filePath);
  res.writeHead(200, {
    "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
  });
  res.end(readFileSync(filePath));
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();

const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext();
  const page = await context.newPage();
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

  await page.goto(`http://127.0.0.1:${port}/`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForFunction(() =>
    Boolean(
      document.getElementById("player")?.shadowRoot?.querySelector("iframe"),
    ),
  );

  const initial = await page.evaluate(() => ({
    iframeSrc: document
      .getElementById("player")
      ?.shadowRoot?.querySelector("iframe")
      ?.getAttribute("src"),
    litVersionsCount: Array.isArray(globalThis.litElementVersions)
      ? globalThis.litElementVersions.length
      : 0,
    sameRegistry:
      document.getElementById("registry-status")?.dataset.sameRegistry,
    ssrOutput: document.getElementById("ssr-output")?.textContent,
  }));

  assert.equal(initial.ssrOutput, "https://player.vimeo.com/video/76979871");
  assert.equal(initial.iframeSrc, "https://player.vimeo.com/video/76979871");
  assert.equal(initial.sameRegistry, "true");
  assert.equal(initial.litVersionsCount, 1, "Expected 1 lit runtime version");

  await page.fill("#url-input", "https://youtu.be/Bd8_vO5zrjo");
  await page.waitForFunction(
    () =>
      document
        .getElementById("player")
        ?.shadowRoot?.querySelector("iframe")
        ?.getAttribute("src") === "https://www.youtube.com/embed/Bd8_vO5zrjo",
  );
  assert.equal(
    await page.textContent("#client-output"),
    "https://www.youtube.com/embed/Bd8_vO5zrjo",
  );

  // Random button switches to another confirmed embed URL.
  const beforeRandom = await page.inputValue("#url-input");
  await page.click("#reroll-url");
  await page.waitForFunction(
    (prev) =>
      (document.getElementById("url-input")?.value ?? "") !== prev &&
      (document.getElementById("client-output")?.textContent ?? "").startsWith(
        "https://",
      ),
    beforeRandom,
  );
  const randomOutput = await page.textContent("#client-output");
  await page.waitForFunction(
    (expected) =>
      document
        .getElementById("player")
        ?.shadowRoot?.querySelector("iframe")
        ?.getAttribute("src") === expected,
    randomOutput,
  );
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
