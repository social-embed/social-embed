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
  await page.evaluate(() => {
    delete document.documentElement.dataset.theme;
  });

  // Wrapperless <o-embed activation="click"> starts locked with 16:9 Vimeo CSS.
  const info = await page.evaluate(() => {
    const embed = document.querySelector("o-embed");
    const iframe = embed.shadowRoot.querySelector("iframe");
    const cs = getComputedStyle(embed);
    const r = iframe.getBoundingClientRect();
    return {
      activation: embed.getAttribute("activation"),
      borderTopWidth: cs.borderTopWidth,
      iframePointerEvents: getComputedStyle(iframe).pointerEvents,
      paddingTop: cs.paddingTop,
      part: iframe.getAttribute("part"),
      size: `${Math.round(r.width)}x${Math.round(r.height)}`,
    };
  });
  assert.equal(info.activation, "click");
  assert.equal(info.paddingTop, "0px");
  assert.equal(info.borderTopWidth, "0px");
  assert.equal(info.part, "iframe");
  assert.equal(info.iframePointerEvents, "none");
  assert.equal(info.size, "640x360");

  await page.click(".ql-editor p");
  const target = page.locator(".ql-editor o-embed").first();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  assert.ok(box, "missing boundingBox");

  // Click 1 selects without unlocking.
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(
    () =>
      document
        .querySelector(".ql-editor o-embed")
        ?.getAttribute("data-selected") === "true",
  );
  const afterClick1 = await page.evaluate(() =>
    document
      .querySelector(".ql-editor o-embed")
      .hasAttribute("data-interactive"),
  );
  assert.equal(afterClick1, false);

  // Drag-and-drop reorder below Second paragraph + Undo.
  const secondPBox = await page.locator(".ql-editor p").last().boundingBox();
  assert.ok(secondPBox, "missing Second paragraph box");
  await page.evaluate(
    ({ sx, sy, tx, ty }) => {
      const src = document.querySelector(".ql-editor o-embed");
      const dst = [...document.querySelectorAll(".ql-editor p")].at(-1);
      const dt = new DataTransfer();
      src.dispatchEvent(
        new DragEvent("dragstart", {
          bubbles: true,
          cancelable: true,
          clientX: sx,
          clientY: sy,
          dataTransfer: dt,
        }),
      );
      dst.dispatchEvent(
        new DragEvent("dragover", {
          bubbles: true,
          cancelable: true,
          clientX: tx,
          clientY: ty,
          dataTransfer: dt,
        }),
      );
      dst.dispatchEvent(
        new DragEvent("drop", {
          bubbles: true,
          cancelable: true,
          clientX: tx,
          clientY: ty,
          dataTransfer: dt,
        }),
      );
      src.dispatchEvent(
        new DragEvent("dragend", {
          bubbles: true,
          cancelable: true,
          clientX: tx,
          clientY: ty,
          dataTransfer: dt,
        }),
      );
    },
    {
      sx: box.x + 24,
      sy: box.y + 24,
      tx: secondPBox.x + 24,
      ty: secondPBox.y + secondPBox.height - 2,
    },
  );
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") > html.indexOf("Second");
  });
  await page.evaluate(() => window.__quill?.history.undo());
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") < html.indexOf("Second");
  });

  // Drag gesture (>5px) must not unlock.
  const boxNow = await page.locator(".ql-editor o-embed").first().boundingBox();
  await page.mouse.move(boxNow.x + 24, boxNow.y + 24);
  await page.mouse.down();
  await page.mouse.move(boxNow.x + 48, boxNow.y + 24, { steps: 4 });
  await page.mouse.up();
  const afterDrag = await page.evaluate(() =>
    document
      .querySelector(".ql-editor o-embed")
      .hasAttribute("data-interactive"),
  );
  assert.equal(afterDrag, false);

  const selectEmbed = () =>
    page.evaluate(() => {
      const q = window.__quill;
      let idx = 0;
      for (const op of q.getContents().ops) {
        if (typeof op.insert === "object" && op.insert?.oembed) {
          q.focus();
          q.setSelection(idx, 1, "user");
          return idx;
        }
        idx += typeof op.insert === "string" ? op.insert.length : 1;
      }
      return -1;
    });
  await selectEmbed();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() =>
    document
      .querySelector(".ql-editor o-embed")
      ?.hasAttribute("data-interactive"),
  );

  // External Lock embed button re-locks.
  await page.click("#lock-embed");
  await page.waitForFunction(
    () =>
      !document
        .querySelector(".ql-editor o-embed")
        ?.hasAttribute("data-interactive"),
  );

  // Space unlocks, Escape re-locks; Enter unlocks, outside click re-locks.
  await selectEmbed();
  await page.keyboard.press("Space");
  await page.waitForFunction(() =>
    document
      .querySelector(".ql-editor o-embed")
      ?.hasAttribute("data-interactive"),
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () =>
      !document
        .querySelector(".ql-editor o-embed")
        ?.hasAttribute("data-interactive"),
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(() =>
    document
      .querySelector(".ql-editor o-embed")
      ?.hasAttribute("data-interactive"),
  );
  await page.click("h1");
  await page.waitForFunction(
    () =>
      !document
        .querySelector(".ql-editor o-embed")
        ?.hasAttribute("data-interactive"),
  );

  // Touch/keyboard reorder buttons and Alt+ArrowDown/Alt+ArrowUp.
  await selectEmbed();
  await page.click("#move-down");
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") > html.indexOf("Second");
  });
  await page.click("#move-up");
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") < html.indexOf("Second");
  });
  await page.keyboard.press("Alt+ArrowDown");
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") > html.indexOf("Second");
  });
  await page.keyboard.press("Alt+ArrowUp");
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") < html.indexOf("Second");
  });

  // Pointerless synthetic click 1 selects and click 2 unlocks.
  await page.click(".ql-editor p");
  await page.evaluate(() => {
    document.querySelector("o-embed")?.click();
  });
  await page.waitForFunction(() =>
    document.querySelector("o-embed")?.hasAttribute("data-selected"),
  );
  assert.equal(
    await page.evaluate(() =>
      document.querySelector("o-embed")?.hasAttribute("data-interactive"),
    ),
    false,
  );
  await page.evaluate(() => {
    document.querySelector("o-embed")?.click();
  });
  await page.waitForFunction(() =>
    document.querySelector("o-embed")?.hasAttribute("data-interactive"),
  );
  await page.click("#lock-embed");
  await page.waitForFunction(
    () => !document.querySelector("o-embed")?.hasAttribute("data-interactive"),
  );

  // Aliased <a href> HTML paste must NOT convert into an embed.
  const countBeforeAliased = await page.locator("o-embed").count();
  await page.evaluate(() => {
    const q = window.__quill;
    q.setSelection(Math.max(0, q.getLength() - 1), 0, "silent");
    const dt = new DataTransfer();
    dt.setData("text/plain", "https://youtu.be/Bd8_vO5zrjo");
    dt.setData(
      "text/html",
      '<a href="https://example.com/other">https://youtu.be/Bd8_vO5zrjo</a>',
    );
    q.root.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      }),
    );
  });
  assert.equal(await page.locator("o-embed").count(), countBeforeAliased);

  // Matching single-link HTML wrapper converts into an embed.
  const countBeforeSimpleHtml = await page.locator("o-embed").count();
  await page.evaluate(() => {
    const q = window.__quill;
    q.setSelection(Math.max(0, q.getLength() - 1), 0, "silent");
    const dt = new DataTransfer();
    dt.setData("text/plain", "https://youtu.be/Bd8_vO5zrjo");
    dt.setData(
      "text/html",
      '<a href="https://youtu.be/Bd8_vO5zrjo">https://youtu.be/Bd8_vO5zrjo</a>',
    );
    q.root.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      }),
    );
  });
  await page.waitForFunction(
    (expected) => document.querySelectorAll("o-embed").length === expected,
    countBeforeSimpleHtml + 1,
  );
  await page.evaluate(() => {
    const q = window.__quill;
    q.history.undo();
  });
  assert.equal(await page.locator("o-embed").count(), countBeforeSimpleHtml);

  // Serialized HTML must stay clean.
  const initialHtml = await page.textContent("#html-out");
  for (const forbidden of [
    "activation=",
    "data-interactive",
    "data-selected",
    "contenteditable",
    "tabindex",
    "<iframe",
  ]) {
    assert.ok(
      !initialHtml?.includes(forbidden),
      `leaked ${forbidden} in ${initialHtml}`,
    );
  }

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

  // Bare plain-text URL paste.
  await page.evaluate(() => {
    const q = window.__quill;
    q.setSelection(Math.max(0, q.getLength() - 1), 0, "silent");
    const dt = new DataTransfer();
    dt.setData("text/plain", "https://youtu.be/Bd8_vO5zrjo");
    q.root.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      }),
    );
  });
  await page.waitForFunction(() =>
    [...document.querySelectorAll("o-embed")].some(
      (el) =>
        el.shadowRoot?.querySelector("iframe")?.getAttribute("src") ===
        "https://www.youtube.com/embed/Bd8_vO5zrjo",
    ),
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
    [...document.querySelectorAll("o-embed")].some(
      (el) =>
        el.shadowRoot?.querySelector("iframe")?.getAttribute("src") ===
        "https://www.youtube.com/embed/Bd8_vO5zrjo",
    ),
  );

  // Insert, Undo/Redo, Arrow navigation, and Backspace deletion.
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
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(
    (expected) => window.__quill?.getSelection()?.index === expected,
    endIndex,
  );
  await page.waitForFunction(
    () =>
      document.querySelectorAll('o-embed[data-selected="true"]').length === 0,
  );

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

  // Random embed button.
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
