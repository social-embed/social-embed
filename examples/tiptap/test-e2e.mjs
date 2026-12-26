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
    const node = document.querySelector(".oembed-node-view");
    const iframe = node.shadowRoot.querySelector("iframe");
    const cs = getComputedStyle(node);
    const r = iframe.getBoundingClientRect();
    return {
      activation: node.getAttribute("activation"),
      borderTopWidth: cs.borderTopWidth,
      iframePointerEvents: getComputedStyle(iframe).pointerEvents,
      paddingTop: cs.paddingTop,
      part: iframe.getAttribute("part"),
      size: `${Math.round(r.width)}x${Math.round(r.height)}`,
      tagName: node.tagName,
    };
  });
  assert.equal(info.tagName, "O-EMBED");
  assert.equal(info.activation, "click");
  assert.equal(info.paddingTop, "0px");
  assert.equal(info.borderTopWidth, "0px");
  assert.equal(info.part, "iframe");
  assert.equal(info.iframePointerEvents, "none");
  assert.equal(info.size, "640x360");

  // Click 1 selects without unlocking.
  await page.click(".ProseMirror p");
  const target = page.locator(".oembed-node-view").first();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  assert.ok(box, "missing boundingBox");

  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const afterClick1 = await page.evaluate(() => {
    const node = document.querySelector(".oembed-node-view");
    return {
      interactive: node.hasAttribute("data-interactive"),
      selected: node.classList.contains("ProseMirror-selectednode"),
    };
  });
  assert.equal(afterClick1.selected, true);
  assert.equal(afterClick1.interactive, false);

  // Drag-and-drop reorder below Second paragraph + Undo.
  const secondPBox = await page.locator(".ProseMirror p").last().boundingBox();
  assert.ok(secondPBox, "missing Second paragraph box");
  await page.evaluate(
    ({ sx, sy, tx, ty }) => {
      const src = document.querySelector(".oembed-node-view");
      const dst = [...document.querySelectorAll(".ProseMirror p")].at(-1);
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
  await page.evaluate(() => window.__tiptapEditor?.commands.undo());
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") < html.indexOf("Second paragraph");
  });

  // Real mouse drag on selected embed fires dragstart and stays locked.
  await page.click(".ProseMirror p");
  const boxNow = await target.boundingBox();
  await page.mouse.click(
    boxNow.x + boxNow.width / 2,
    boxNow.y + boxNow.height / 2,
  );
  await page.evaluate(() => {
    window.__dragCount = 0;
    document
      .querySelector(".oembed-node-view")
      .addEventListener("dragstart", () => {
        window.__dragCount += 1;
      });
  });
  await page.mouse.move(boxNow.x + 24, boxNow.y + 24);
  await page.mouse.down();
  await page.mouse.move(boxNow.x + 24, boxNow.y + 64, { steps: 4 });
  await page.mouse.up();
  const afterDrag = await page.evaluate(() => ({
    dragCount: window.__dragCount,
    interactive: document
      .querySelector(".oembed-node-view")
      .hasAttribute("data-interactive"),
  }));
  assert.equal(afterDrag.interactive, false);
  assert.ok(afterDrag.dragCount >= 1);

  // Click 2 unlocks; Lock embed button re-locks.
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForFunction(() =>
    document
      .querySelector(".oembed-node-view")
      ?.hasAttribute("data-interactive"),
  );
  await page.click("#lock-embed");
  await page.waitForFunction(
    () =>
      !document
        .querySelector(".oembed-node-view")
        ?.hasAttribute("data-interactive"),
  );

  // Pointerless synthetic click 1 selects and click 2 unlocks.
  await page.click(".ProseMirror p");
  await page.evaluate(() => {
    document.querySelector(".oembed-node-view")?.click();
  });
  await page.waitForFunction(() =>
    document
      .querySelector(".oembed-node-view")
      ?.classList.contains("ProseMirror-selectednode"),
  );
  assert.equal(
    await page.evaluate(() =>
      document
        .querySelector(".oembed-node-view")
        ?.hasAttribute("data-interactive"),
    ),
    false,
  );
  await page.evaluate(() => {
    document.querySelector(".oembed-node-view")?.click();
  });
  await page.waitForFunction(() =>
    document
      .querySelector(".oembed-node-view")
      ?.hasAttribute("data-interactive"),
  );
  await page.click("#lock-embed");
  await page.waitForFunction(
    () =>
      !document
        .querySelector(".oembed-node-view")
        ?.hasAttribute("data-interactive"),
  );

  // parseHTML ignores blank/whitespace-only url attributes.
  const beforeBlank = await page.locator("o-embed").count();
  await page.evaluate(() => {
    window.__tiptapEditor?.commands.setContent(
      '<p>Hi</p><o-embed url="   "></o-embed>',
    );
  });
  assert.equal(await page.locator("o-embed").count(), 0);
  await page.evaluate(() => {
    const ed = window.__tiptapEditor;
    ed?.commands.setContent(
      '<p>First paragraph — drag the embed above or below this text.</p><o-embed url="https://vimeo.com/76979871"></o-embed><p>Second paragraph — drop target below the embed.</p>',
    );
    let pos = -1;
    ed?.state.doc.descendants((node, p) => {
      if (node.type.name === "oEmbed") pos = p;
    });
    if (pos >= 0) {
      ed?.commands.setNodeSelection(pos);
      ed?.view.focus();
    }
  });
  assert.equal(await page.locator("o-embed").count(), beforeBlank);

  // Space unlocks, Escape re-locks; Enter unlocks, outside click re-locks.
  await page.keyboard.press("Space");
  await page.waitForFunction(() =>
    document
      .querySelector(".oembed-node-view")
      ?.hasAttribute("data-interactive"),
  );
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () =>
      !document
        .querySelector(".oembed-node-view")
        ?.hasAttribute("data-interactive"),
  );
  await page.keyboard.press("Enter");
  await page.waitForFunction(() =>
    document
      .querySelector(".oembed-node-view")
      ?.hasAttribute("data-interactive"),
  );
  await page.click("h1");
  await page.waitForFunction(
    () =>
      !document
        .querySelector(".oembed-node-view")
        ?.hasAttribute("data-interactive"),
  );

  // Touch/keyboard reorder buttons and Alt+ArrowDown/Alt+ArrowUp.
  await page.evaluate(() => {
    const ed = window.__tiptapEditor;
    let pos = -1;
    ed.state.doc.descendants((node, p) => {
      if (node.type.name === "oEmbed") pos = p;
    });
    ed.commands.setNodeSelection(pos);
    ed.view.focus();
  });
  const htmlBeforeMove = await page.textContent("#html-out");
  await page.click("#move-down");
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") > html.indexOf("Second paragraph");
  });
  assert.equal(
    await page.getAttribute("#move-down", "aria-disabled"),
    "true",
    "move-down should disable once the embed reaches the end",
  );
  assert.ok(
    !(await page.textContent("#html-out"))?.endsWith("<p></p>"),
    `trailingNode appended an empty <p></p>: ${await page.textContent("#html-out")}`,
  );
  await page.click("#move-up");
  await page.waitForFunction(() => {
    const html = document.getElementById("html-out")?.textContent ?? "";
    return html.indexOf("o-embed") < html.indexOf("Second paragraph");
  });
  assert.equal(
    await page.textContent("#html-out"),
    htmlBeforeMove,
    "move-up should restore exact serialized HTML without trailing <p></p>",
  );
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

  // Serialized HTML must stay clean.
  const initialHtml = await page.textContent("#html-out");
  for (const forbidden of [
    "activation=",
    "data-interactive",
    "data-selected",
    "contenteditable",
    "oembed-node-view",
    "tabindex",
    "<iframe",
  ]) {
    assert.ok(
      !initialHtml?.includes(forbidden),
      `leaked ${forbidden} in ${initialHtml}`,
    );
  }

  // Multi-word paste does not collapse into an embed.
  await page.evaluate(() => window.__tiptapEditor?.commands.focus("end"));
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

  // Bare URL paste.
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
  await page.waitForFunction(() =>
    [...document.querySelectorAll("o-embed")].some(
      (el) =>
        el.shadowRoot?.querySelector("iframe")?.getAttribute("src") ===
        "https://www.youtube.com/embed/Bd8_vO5zrjo",
    ),
  );

  // Undo/redo verifies paste is a single step.
  const countAfterPaste = await page.locator("o-embed").count();
  await page.evaluate(() => window.__tiptapEditor?.commands.undo());
  assert.equal(await page.locator("o-embed").count(), countAfterPaste - 1);
  await page.evaluate(() => window.__tiptapEditor?.commands.redo());
  assert.equal(await page.locator("o-embed").count(), countAfterPaste);

  // Round-trip into a fresh editor instance.
  await page.evaluate(() => window.__reloadTipTapFromHtml?.());
  await page.waitForFunction(() =>
    [...document.querySelectorAll("o-embed")].some(
      (el) =>
        el.shadowRoot?.querySelector("iframe")?.getAttribute("src") ===
        "https://www.youtube.com/embed/Bd8_vO5zrjo",
    ),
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
