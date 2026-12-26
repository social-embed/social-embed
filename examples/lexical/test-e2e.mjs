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

  await page.click("#editor p");
  const target = page.locator("#editor o-embed").first();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  assert.ok(box, "missing boundingBox");

  // Click 1 selects without unlocking.
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(
    () =>
      document
        .querySelector("#editor o-embed")
        ?.getAttribute("data-selected") === "true",
  );
  const afterClick1 = await page.evaluate(() =>
    document.querySelector("#editor o-embed").hasAttribute("data-interactive"),
  );
  assert.equal(afterClick1, false);

  // Drag-and-drop reorder below Second paragraph + Undo.
  const secondPBox = await page.locator("#editor p").last().boundingBox();
  assert.ok(secondPBox, "missing Second paragraph box");
  await page.evaluate(
    ({ sx, sy, tx, ty }) => {
      const src = document.querySelector("#editor o-embed");
      const dst = [...document.querySelectorAll("#editor p")].at(-1);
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
    return html.indexOf("o-embed") > html.indexOf("Second paragraph");
  });
  await page.evaluate(() => window.__lexicalUndo?.());
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") < html.indexOf("Second paragraph");
  });

  // Drag gesture (>5px) must not unlock.
  const boxNow = await page.locator("#editor o-embed").first().boundingBox();
  await page.mouse.move(boxNow.x + 24, boxNow.y + 24);
  await page.mouse.down();
  await page.mouse.move(boxNow.x + 48, boxNow.y + 24, { steps: 4 });
  await page.mouse.up();
  const afterDrag = await page.evaluate(() =>
    document.querySelector("#editor o-embed").hasAttribute("data-interactive"),
  );
  assert.equal(afterDrag, false);

  // Click 2 unlocks; Lock embed button re-locks.
  await page.evaluate(() => {
    const node = document.querySelector("#editor o-embed");
    if (node.getAttribute("data-selected") !== "true") {
      window.__lexicalSelectLastOEmbed?.();
    }
  });
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() =>
    document.querySelector("#editor o-embed")?.hasAttribute("data-interactive"),
  );
  await page.click("#lock-embed");
  await page.waitForFunction(
    () =>
      !document
        .querySelector("#editor o-embed")
        ?.hasAttribute("data-interactive"),
  );

  // Space unlocks, Escape re-locks; Enter unlocks, outside click re-locks.
  await page.evaluate(() => window.__lexicalSelectLastOEmbed?.());
  await page.evaluate(() => document.getElementById("editor")?.focus());
  await page.keyboard.press("Space");
  await page.waitForFunction(() =>
    document.querySelector("#editor o-embed")?.hasAttribute("data-interactive"),
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () =>
      !document
        .querySelector("#editor o-embed")
        ?.hasAttribute("data-interactive"),
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(() =>
    document.querySelector("#editor o-embed")?.hasAttribute("data-interactive"),
  );
  await page.click("h1");
  await page.waitForFunction(
    () =>
      !document
        .querySelector("#editor o-embed")
        ?.hasAttribute("data-interactive"),
  );

  // Touch/keyboard reorder buttons and Alt+ArrowDown/Alt+ArrowUp.
  await page.evaluate(() => window.__lexicalSelectLastOEmbed?.());
  await page.click("#move-down");
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") > html.indexOf("Second paragraph");
  });
  await page.click("#move-up");
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") < html.indexOf("Second paragraph");
  });
  await page.keyboard.press("Alt+ArrowDown");
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") > html.indexOf("Second paragraph");
  });
  await page.keyboard.press("Alt+ArrowUp");
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") < html.indexOf("Second paragraph");
  });

  // Adjacent-sibling no-op drop (bottom half of previous paragraph) must not announce a move.
  await page.evaluate(() => {
    const status = document.getElementById("embed-status");
    if (status) status.textContent = "sentinel";
    const src = document.querySelector("o-embed");
    const firstP = document.querySelector("#editor p");
    const rect = firstP.getBoundingClientRect();
    const dt = new DataTransfer();
    src.dispatchEvent(
      new DragEvent("dragstart", {
        bubbles: true,
        cancelable: true,
        dataTransfer: dt,
      }),
    );
    firstP.dispatchEvent(
      new DragEvent("drop", {
        bubbles: true,
        cancelable: true,
        clientX: rect.left + 12,
        clientY: rect.bottom - 2,
        dataTransfer: dt,
      }),
    );
    src.dispatchEvent(
      new DragEvent("dragend", { bubbles: true, cancelable: true }),
    );
  });
  assert.equal(await page.textContent("#embed-status"), "sentinel");

  // Pointerless synthetic click 1 selects and click 2 unlocks; Alt+ArrowDown reparenting resets interactive flags.
  await page.click("h1");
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
  await page.evaluate(() => {
    document.getElementById("editor")?.focus();
  });
  await page.keyboard.press("Alt+ArrowDown");
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") > html.indexOf("Second paragraph");
  });
  const afterReparent = await page.evaluate(() => {
    const el = document.querySelector("o-embed");
    return {
      draggable: el?.draggable,
      interactive: el?.hasAttribute("data-interactive"),
    };
  });
  assert.equal(afterReparent.interactive, false);
  assert.equal(afterReparent.draggable, true);
  await page.keyboard.press("Alt+ArrowUp");
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") < html.indexOf("Second paragraph");
  });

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

  // Multi-word paste does not collapse into an embed.
  await page.evaluate(() => window.__lexicalFocusLastParagraph?.());
  const countBeforeProse = await page.locator("o-embed").count();
  await page.evaluate(() => {
    const ed = document.getElementById("editor");
    ed.focus();
    const dt = new DataTransfer();
    dt.setData(
      "text/plain",
      "https://youtu.be/Bd8_vO5zrjo?t=10 some trailing prose",
    );
    ed.dispatchEvent(
      new ClipboardEvent("paste", {
        bubbles: true,
        cancelable: true,
        clipboardData: dt,
      }),
    );
  });
  assert.equal(await page.locator("o-embed").count(), countBeforeProse);

  // Bare plain-text URL paste via Lexical PASTE_COMMAND.
  await page.evaluate(() => {
    const ed = document.getElementById("editor");
    ed.focus();
    const dt = new DataTransfer();
    dt.setData("text/plain", "https://youtu.be/Bd8_vO5zrjo");
    ed.dispatchEvent(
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
    serialized?.includes('<o-embed url="https://youtu.be/Bd8_vO5zrjo">'),
    `Expected <o-embed> in HTML, got: ${serialized}`,
  );
  assert.ok(!serialized?.includes("<iframe"));

  // Round-trip into fresh Lexical editor instance.
  await page.evaluate(() => window.__reloadLexicalFromHtml?.());
  await page.waitForFunction(() =>
    [...document.querySelectorAll("o-embed")].some(
      (el) =>
        el.shadowRoot?.querySelector("iframe")?.getAttribute("src") ===
        "https://www.youtube.com/embed/Bd8_vO5zrjo",
    ),
  );

  // Insert + Undo/Redo + NodeSelection + Backspace removal.
  await page.click("#insert-yt");
  const countAfterInsert = await page.locator("o-embed").count();
  await page.evaluate(() => window.__lexicalUndo?.());
  await page.waitForFunction(
    (expected) => document.querySelectorAll("o-embed").length === expected,
    countAfterInsert - 1,
  );
  await page.evaluate(() => window.__lexicalRedo?.());
  await page.waitForFunction(
    (expected) => document.querySelectorAll("o-embed").length === expected,
    countAfterInsert,
  );

  await page.evaluate(() => window.__lexicalFocusLastParagraph?.());
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(
    () => window.__lexicalIsOEmbedNodeSelected?.() === true,
  );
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
  console.log("lexical example E2E ok");
} catch (error) {
  if (process.env.PW_ARTIFACT_DIR) {
    const { mkdirSync } = await import("node:fs");
    mkdirSync(process.env.PW_ARTIFACT_DIR, { recursive: true });
    await browser
      .contexts()[0]
      ?.pages()[0]
      ?.screenshot({
        fullPage: true,
        path: path.join(process.env.PW_ARTIFACT_DIR, "lexical-failure.png"),
      })
      .catch(() => {});
  }
  throw error;
} finally {
  await browser.close();
  server.close();
}
