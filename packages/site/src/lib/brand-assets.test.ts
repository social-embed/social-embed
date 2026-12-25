// @vitest-environment node

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

const publicDir = fileURLToPath(new URL("../../public/", import.meta.url));

describe("generated brand assets", () => {
  it("writes a 4-frame favicon.ico (16, 32, 48, 256)", async () => {
    const buf = await readFile(path.join(publicDir, "favicon.ico"));
    expect(buf.readUInt16LE(0)).toBe(0);
    expect(buf.readUInt16LE(2)).toBe(1);
    expect(buf.readUInt16LE(4)).toBe(4);
    const dims = [0, 1, 2, 3].map((i) => buf[6 + i * 16] || 256);
    expect(dims).toEqual([16, 32, 48, 256]);
    const pngOffset = buf.readUInt32LE(6 + 3 * 16 + 12);
    expect(buf.subarray(pngOffset, pngOffset + 4).toString("hex")).toBe(
      "89504e47",
    );
  });

  it("writes opaque social cards with GitHub 80px safe inset and <1 MB size", async () => {
    for (const [file, width, height] of [
      ["opengraph.png", 1200, 630],
      ["opengraph.jpg", 1200, 630],
      ["twitter.png", 1200, 600],
      ["github-social.png", 1280, 640],
    ] as const) {
      const buf = await readFile(path.join(publicDir, file));
      const meta = await sharp(buf).metadata();
      expect(meta.width).toBe(width);
      expect(meta.height).toBe(height);
      expect(meta.hasAlpha).toBe(false);
      if (file === "github-social.png") {
        expect(buf.length).toBeLessThan(1_000_000);
        const raw = await sharp(buf)
          .raw()
          .toBuffer({ resolveWithObject: true });
        const bgR = raw.data[0];
        const bgG = raw.data[1];
        const bgB = raw.data[2];
        const ch = raw.info.channels;
        let mismatch: string | null = null;
        for (let y = 0; y < height && !mismatch; y += 1) {
          for (let x = 0; x < width; x += 1) {
            if (x >= 80 && x < width - 80 && y >= 80 && y < height - 80)
              continue;
            const i = (y * width + x) * ch;
            if (
              raw.data[i] !== bgR ||
              raw.data[i + 1] !== bgG ||
              raw.data[i + 2] !== bgB
            ) {
              mismatch = `${file} pixel (${x},${y}) = rgb(${raw.data[i]},${raw.data[i + 1]},${raw.data[i + 2]}), expected rgb(${bgR},${bgG},${bgB})`;
              break;
            }
          }
        }
        expect(mismatch).toBeNull();
      }
    }
  });

  it("keeps maskable icons inside the W3C 0.4*size safe circle", async () => {
    for (const size of [192, 512]) {
      const buf = await readFile(path.join(publicDir, `maskable-${size}.png`));
      const { data, info } = await sharp(buf)
        .raw()
        .toBuffer({ resolveWithObject: true });
      const center = size / 2;
      const safeR2 = (size * 0.4) ** 2;
      const bgR = data[0];
      const bgG = data[1];
      const bgB = data[2];
      let mismatch: string | null = null;
      for (let y = 0; y < size && !mismatch; y += 1) {
        for (let x = 0; x < size; x += 1) {
          const d2 = (x + 0.5 - center) ** 2 + (y + 0.5 - center) ** 2;
          if (d2 <= safeR2) continue;
          const i = (y * size + x) * info.channels;
          if (data[i] !== bgR || data[i + 1] !== bgG || data[i + 2] !== bgB) {
            mismatch = `maskable-${size}.png pixel (${x},${y}) = rgb(${data[i]},${data[i + 1]},${data[i + 2]}), expected rgb(${bgR},${bgG},${bgB})`;
            break;
          }
        }
      }
      expect(mismatch).toBeNull();
    }
  });

  it("links only existing icon files in site.webmanifest", async () => {
    const raw = await readFile(
      path.join(publicDir, "site.webmanifest"),
      "utf8",
    );
    const manifest = JSON.parse(raw) as {
      icons: Array<{ src: string }>;
    };
    expect(manifest.icons.length).toBeGreaterThanOrEqual(4);
    for (const icon of manifest.icons) {
      const target = path.join(publicDir, icon.src.replace(/^\//, ""));
      const meta = await sharp(target).metadata();
      expect(meta.format).toBe("png");
    }
  });
});
