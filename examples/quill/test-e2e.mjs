import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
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
  res.writeHead(200, {
    "Content-Type":
      MIME_TYPES[path.extname(filePath)] ?? "application/octet-stream",
  });
  res.end(readFileSync(filePath));
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();

const browser = await chromium.launch({ headless: true });
try {
  const page = await browser.newPage();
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
      document.querySelector("o-embed")?.shadowRoot?.querySelector("iframe"),
    ),
  );

  // Dark mode must override Quill Snow's hardcoded #444 toolbar icon stroke.
  const darkIconStroke = await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
    const strokeEl = document.querySelector(".ql-snow .ql-stroke");
    return strokeEl ? getComputedStyle(strokeEl).stroke : "";
  });
  assert.notEqual(darkIconStroke, "rgb(68, 68, 68)");
  assert.equal(darkIconStroke, "rgb(241, 245, 249)");

  // Multi-word paste containing a URL must not collapse into an embed.
  const countBeforeProse = await page.locator("o-embed").count();
  await page.evaluate(() => {
    const q = window.__quill;
    q.setSelection(Math.max(0, q.getLength() - 1), 0, "silent");
    const dt = new DataTransfer();
    dt.setData(
      "text/plain",
      "https://youtu.be/Bd8_vO5zrjo?t=10 some trailing prose",
    );
    q.root.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      }),
    );
  });
  assert.equal(await page.locator("o-embed").count(), countBeforeProse);

  // Bare plain-text URL paste (no text/html payload).
  await page.evaluate(() => {
    const q = window.__quill;
    q.setSelection(Math.max(0, q.getLength() - 1), 0, "silent");
    const root = q.root;
    const dt = new DataTransfer();
    dt.setData("text/plain", "https://youtu.be/Bd8_vO5zrjo");
    root.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      }),
    );
  });

  await page.waitForFunction(() =>
    [...document.querySelectorAll("o-embed")]
      .map((el) => el.shadowRoot?.querySelector("iframe")?.getAttribute("src"))
      .includes("https://www.youtube.com/embed/Bd8_vO5zrjo"),
  );

  const serialized = await page.textContent("#html-out");
  assert.ok(
    serialized?.includes(
      '<o-embed url="https://youtu.be/Bd8_vO5zrjo"></o-embed>',
    ),
    `Expected clean <o-embed> HTML, got: ${serialized}`,
  );
  assert.ok(!serialized?.includes("<iframe"));

  // Round-trip reload into fresh Quill instance.
  await page.evaluate(() => window.__reloadQuillFromHtml?.());
  await page.waitForFunction(() =>
    [...document.querySelectorAll("o-embed")]
      .map((el) => el.shadowRoot?.querySelector("iframe")?.getAttribute("src"))
      .includes("https://www.youtube.com/embed/Bd8_vO5zrjo"),
  );

  // Arrow navigation and Backspace deletion + Undo/Redo.
  await page.click("#insert-yt");
  const countAfterInsert = await page.locator("o-embed").count();
  await page.evaluate(() => window.__quill?.history.undo());
  assert.equal(await page.locator("o-embed").count(), countAfterInsert - 1);
  await page.evaluate(() => window.__quill?.history.redo());
  assert.equal(await page.locator("o-embed").count(), countAfterInsert);

  const endIndex = await page.evaluate(() => {
    const q = window.__quill;
    const idx = Math.max(0, q.getLength() - 1);
    q.focus();
    q.setSelection(idx, 0, "user");
    return q.getSelection()?.index ?? -1;
  });
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(
    (expected) => window.__quill?.getSelection()?.index === expected,
    endIndex - 1,
  );
  await page.waitForFunction(
    () =>
      document.querySelectorAll('o-embed[data-selected="true"]').length === 1,
  );
  const selectedHtml = await page.textContent("#html-out");
  assert.ok(!selectedHtml?.includes("data-selected"));
  assert.ok(!selectedHtml?.includes("contenteditable"));
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(
    (expected) => window.__quill?.getSelection()?.index === expected,
    endIndex,
  );
  await page.waitForFunction(
    () =>
      document.querySelectorAll('o-embed[data-selected="true"]').length === 0,
  );

  // Select the embedded block boundary and delete via keyboard Backspace.
  await page.evaluate(() => {
    const q = window.__quill;
    q.focus();
    q.setSelection(Math.max(0, q.getLength() - 1), 0, "user");
  });
  await page.keyboard.press("Backspace");
  await page.waitForFunction(
    (expected) => document.querySelectorAll("o-embed").length === expected,
    countAfterInsert - 1,
  );

  // Random embed button inserts a confirmed embed URL that renders a shadow iframe.
  const countBeforeRandom = await page.locator("o-embed").count();
  await page.click("#insert-random");
  await page.waitForFunction(
    (expected) => document.querySelectorAll("o-embed").length === expected,
    countBeforeRandom + 1,
  );
  await page.waitForFunction(() => {
    const embeds = document.querySelectorAll("o-embed");
    const last = embeds[embeds.length - 1];
    return (
      last?.shadowRoot?.querySelector("iframe")?.getAttribute("src") ?? ""
    ).startsWith("https://");
  });

  assert.equal(errors.length, 0, `browser errors: ${errors.join("; ")}`);
  console.log("quill example E2E ok");
} catch (error) {
  if (process.env.PW_ARTIFACT_DIR) {
    const { mkdirSync } = await import("node:fs");
    mkdirSync(process.env.PW_ARTIFACT_DIR, { recursive: true });
    await browser
      .contexts()[0]
      ?.pages()[0]
      ?.screenshot({
        fullPage: true,
        path: path.join(process.env.PW_ARTIFACT_DIR, "quill-failure.png"),
      })
      .catch(() => {});
  }
  throw error;
} finally {
  await browser.close();
  server.close();
}
