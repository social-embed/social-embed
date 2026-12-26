// @vitest-environment node

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { checkDistHtmlLinks } from "./astro-site-link-check";

describe("astro-site-link-check", () => {
  it("reports broken links, missing anchors, path traversal, malformed URIs, and missing embeds", () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "se-link-check-"));
    const distDir = path.join(tmpRoot, "dist");
    try {
      fs.mkdirSync(path.join(distDir, "examples-embed", "astro"), {
        recursive: true,
      });
      fs.writeFileSync(path.join(tmpRoot, "secret.txt"), "outside");
      fs.writeFileSync(
        path.join(distDir, "examples-embed", "astro", "index.html"),
        "<!doctype html><html><body>ok</body></html>",
      );
      fs.writeFileSync(
        path.join(distDir, "other.html"),
        '<!doctype html><html><body><h1 id="ok">Ok</h1></body></html>',
      );
      fs.writeFileSync(
        path.join(distDir, "index.html"),
        [
          "<!doctype html><html><body>",
          '<a href="other.html#ok">valid</a>',
          '<a href="/missing/">missing</a>',
          '<a href="#nope">same-anchor</a>',
          '<a href="other.html#missing-heading">cross-anchor</a>',
          '<a href="../secret.txt">traversal</a>',
          '<a href="%E0%A4%A">bad-uri</a>',
          "</body></html>",
        ].join("\n"),
      );

      const res = checkDistHtmlLinks(distDir, {
        requiredEmbedSlugs: ["astro", "lexical"],
      });

      expect(res.failures).toEqual([
        "index.html: broken link /missing/",
        "index.html: missing anchor #nope (#nope)",
        "index.html: missing anchor #missing-heading (other.html#missing-heading)",
        "index.html: broken link ../secret.txt",
        "index.html: malformed URI encoding %E0%A4%A",
        "missing staged integration embed: examples-embed/lexical/index.html",
      ]);
    } finally {
      fs.rmSync(tmpRoot, { force: true, recursive: true });
    }
  });

  it("allows known unstaged example embed links only when opted in and examples-embed is absent", () => {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "se-link-check-"));
    const distDir = path.join(tmpRoot, "dist");
    try {
      fs.mkdirSync(distDir, { recursive: true });
      fs.writeFileSync(
        path.join(distDir, "index.html"),
        [
          "<!doctype html><html><body>",
          '<a href="/examples-embed/astro/">astro</a>',
          '<a href="/examples-embed/typo/">typo</a>',
          "</body></html>",
        ].join("\n"),
      );

      expect(
        checkDistHtmlLinks(distDir, { allowUnstagedExampleEmbeds: true })
          .failures,
      ).toEqual(["index.html: broken link /examples-embed/typo/"]);

      expect(checkDistHtmlLinks(distDir).failures).toEqual([
        "index.html: broken link /examples-embed/astro/",
        "index.html: broken link /examples-embed/typo/",
      ]);
    } finally {
      fs.rmSync(tmpRoot, { force: true, recursive: true });
    }
  });
});
