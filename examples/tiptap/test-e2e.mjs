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

  // Trailing prose pasted alongside a URL must not turn into an embed.
  const countBeforeProse = await page.locator("o-embed").count();
  await page.evaluate(() => {
    const pm = document.querySelector(".ProseMirror");
    pm.focus();
    const dt = new DataTransfer();
    dt.setData(
      "text/plain",
      "https://youtu.be/Bd8_vO5zrjo?t=10 some trailing prose",
    );
    pm.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      }),
    );
  });
  assert.equal(await page.locator("o-embed").count(), countBeforeProse);

  // Paste a single plain-text YouTube URL into the editor.
  await page.evaluate(() => {
    const pm = document.querySelector(".ProseMirror");
    pm.focus();
    const dt = new DataTransfer();
    dt.setData("text/plain", "https://youtu.be/Bd8_vO5zrjo");
    pm.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      }),
    );
  });

  await page.waitForFunction(() => {
    const iframes = [...document.querySelectorAll("o-embed")].map((el) =>
      el.shadowRoot?.querySelector("iframe")?.getAttribute("src"),
    );
    return iframes.includes("https://www.youtube.com/embed/Bd8_vO5zrjo");
  });

  // Undo/redo immediately after paste verifies the paste is a single step.
  const countAfterPaste = await page.locator("o-embed").count();
  await page.evaluate(() => window.__tiptapEditor?.commands.undo());
  assert.equal(await page.locator("o-embed").count(), countAfterPaste - 1);
  await page.evaluate(() => window.__tiptapEditor?.commands.redo());
  assert.equal(await page.locator("o-embed").count(), countAfterPaste);

  // Serialized HTML must preserve <o-embed url="..."> with zero raw <iframe>.
  const serialized = await page.textContent("#html-out");
  assert.ok(
    serialized?.includes('<o-embed url="https://youtu.be/Bd8_vO5zrjo">'),
  );
  assert.ok(!serialized?.includes("<iframe"));

  // Round-trip into a fresh editor instance.
  await page.evaluate(() => window.__reloadTipTapFromHtml?.());
  await page.waitForFunction(() =>
    [...document.querySelectorAll("o-embed")]
      .map((el) => el.shadowRoot?.querySelector("iframe")?.getAttribute("src"))
      .includes("https://www.youtube.com/embed/Bd8_vO5zrjo"),
  );

  // Delete selected oEmbed node via Backspace.
  const countBeforeDelete = await page.locator("o-embed").count();
  await page.evaluate(() => {
    const ed = window.__tiptapEditor;
    let pos = -1;
    ed.state.doc.descendants((node, p) => {
      if (node.type.name === "oEmbed") pos = p;
    });
    ed.commands.setNodeSelection(pos);
    ed.view.focus();
  });
  await page.keyboard.press("Backspace");
  assert.equal(await page.locator("o-embed").count(), countBeforeDelete - 1);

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
  console.log("tiptap example E2E ok");
} catch (error) {
  if (process.env.PW_ARTIFACT_DIR) {
    const { mkdirSync } = await import("node:fs");
    mkdirSync(process.env.PW_ARTIFACT_DIR, { recursive: true });
    await browser
      .contexts()[0]
      ?.pages()[0]
      ?.screenshot({
        fullPage: true,
        path: path.join(process.env.PW_ARTIFACT_DIR, "tiptap-failure.png"),
      })
      .catch(() => {});
  }
  throw error;
} finally {
  await browser.close();
  server.close();
}
