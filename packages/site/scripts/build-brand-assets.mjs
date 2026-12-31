import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const require = createRequire(import.meta.url);
const opentype = require("opentype.js");
const wawoff2 = require("wawoff2");

const siteRoot = fileURLToPath(new URL("../", import.meta.url));
const repoRoot = path.resolve(siteRoot, "../..");
const sourceLogoPath = path.join(siteRoot, "src/assets/img/logo.svg");
const publicDir = path.join(siteRoot, "public");

const LIGHT_BG = "#ffffff";
const CARD_BG = "#f8fafc";
const CARD_BORDER = "#e2e8f0";
const PANEL_BG = "#ffffff";
const FG = "#0f172a";
const MUTED = "#475569";
const BRAND_PRIMARY = "#434575";
const INDIGO_TEXT = "#4338ca";
const ORANGE_TEXT = "#c2410c";

async function loadFont(relPath) {
  const candidates = [
    path.join(repoRoot, "node_modules", relPath),
    path.join(siteRoot, "node_modules", relPath),
  ];
  for (const candidate of candidates) {
    let woff2;
    try {
      woff2 = await readFile(candidate);
    } catch {
      // Try next workspace resolution location.
      continue;
    }
    // opentype.js cannot read WOFF2 itself.
    const { buffer, byteOffset, byteLength } = await wawoff2.decompress(woff2);
    return opentype.parse(buffer.slice(byteOffset, byteOffset + byteLength));
  }
  throw new Error(`Could not locate font file: ${relPath}`);
}

const sansBold = await loadFont(
  "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-700-normal.woff2",
);
const sansRegular = await loadFont(
  "@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2",
);
const monoRegular = await loadFont(
  "@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2",
);

const rawLogoSvg = await readFile(sourceLogoPath, "utf8");

function extractTagAttr(source, id, attr) {
  const re = new RegExp(
    `id="${id}"[^>]*?${attr}="([^"]+)"|${attr}="([^"]+)"[^>]*?id="${id}"`,
    "s",
  );
  const match = re.exec(source);
  const value = match?.[1] ?? match?.[2];
  if (!value) {
    throw new Error(`Missing ${attr} for #${id} in logo.svg`);
  }
  return value;
}

const arrowD = extractTagAttr(
  rawLogoSvg,
  "social-embed-logo-container-equal-sign-arrow",
  "d",
);
const containerD = extractTagAttr(
  rawLogoSvg,
  "social-embed-logo-container",
  "d",
);
const eqTopD = extractTagAttr(
  rawLogoSvg,
  "social-embed-logo-container-equal-sign-top",
  "d",
);
const eqBottomD = extractTagAttr(
  rawLogoSvg,
  "social-embed-logo-container-equal-sign-bottom",
  "d",
);

const LOGO_WIDTH = 757.56195;
const LOGO_HEIGHT = 516.47638;
const SQUARE_OFFSET_Y = (LOGO_WIDTH - LOGO_HEIGHT) / 2;

function logoGroupMarkup(monochrome = false) {
  const frameFill = monochrome ? "#000000" : "url(#social-embed-grad)";
  const markFill = monochrome ? "#000000" : "#fe7943";
  return `<g transform="translate(-191.29977,-304.82658)">
    <path fill="${markFill}" transform="scale(2.22261)" d="${arrowD}"/>
    <path fill="${frameFill}" transform="scale(2.22261)" d="${containerD}"/>
    <path fill="${markFill}" transform="scale(2.22261)" d="${eqTopD}"/>
    <path fill="${markFill}" transform="scale(2.22261)" d="${eqBottomD}"/>
  </g>`;
}

const GRAD_DEF = `<defs>
    <linearGradient id="social-embed-grad" gradientUnits="userSpaceOnUse" x1="424.021" y1="338.90811" x2="89.083527" y2="166.87514">
      <stop offset="0" stop-color="#434575"/>
      <stop offset="1" stop-color="#8561AD"/>
    </linearGradient>
  </defs>`;

const squareLogoSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 -${SQUARE_OFFSET_Y.toFixed(3)} ${LOGO_WIDTH} ${LOGO_WIDTH}">
  ${GRAD_DEF}
  ${logoGroupMarkup(false)}
</svg>
`;

const pinnedTabSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 -${SQUARE_OFFSET_Y.toFixed(3)} ${LOGO_WIDTH} ${LOGO_WIDTH}">
  ${logoGroupMarkup(true)}
</svg>
`;

async function rasterSquare(svg, size) {
  return sharp(Buffer.from(svg), {
    density: Math.max(72, (size / 512) * 144),
  })
    .resize(size, size, {
      fit: "contain",
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function opaqueIcon(svg, size, bg, fraction) {
  const inner = Math.floor(size * fraction);
  const iconPng = await rasterSquare(svg, inner);
  const left = Math.floor((size - inner) / 2);
  const top = Math.floor((size - inner) / 2);
  return sharp({
    create: { width: size, height: size, channels: 3, background: bg },
  })
    .composite([{ input: iconPng, left, top }])
    .removeAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer();
}

async function icoFrame(svg, size) {
  const png = await rasterSquare(svg, size);
  if (size === 256) return png;
  const rgba = await sharp(png).ensureAlpha().raw().toBuffer();
  const rowBytes = Math.ceil(size / 32) * 4;
  const dib = Buffer.alloc(40 + size * size * 4 + rowBytes * size);
  dib.writeUInt32LE(40, 0);
  dib.writeInt32LE(size, 4);
  dib.writeInt32LE(size * 2, 8);
  dib.writeUInt16LE(1, 12);
  dib.writeUInt16LE(32, 14);
  dib.writeUInt32LE(size * size * 4, 20);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const src = (y * size + x) * 4;
      const dst = 40 + ((size - 1 - y) * size + x) * 4;
      dib[dst] = rgba[src + 2];
      dib[dst + 1] = rgba[src + 1];
      dib[dst + 2] = rgba[src];
      dib[dst + 3] = rgba[src + 3];
      if (rgba[src + 3] < 128) {
        const maskIdx =
          40 + size * size * 4 + (size - 1 - y) * rowBytes + (x >> 3);
        dib[maskIdx] |= 0x80 >> (x & 7);
      }
    }
  }
  return dib;
}

async function buildFaviconIco(svg) {
  const sizes = [16, 32, 48, 256];
  const images = await Promise.all(
    sizes.map(async (size) => icoFrame(svg, size)),
  );
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach((data, i) => {
    const at = 6 + i * 16;
    header[at] = sizes[i] % 256;
    header[at + 1] = sizes[i] % 256;
    header.writeUInt16LE(1, at + 4);
    header.writeUInt16LE(32, at + 6);
    header.writeUInt32LE(data.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images]);
}

function glyphRun(text, face) {
  const glyphs = [...text].map((ch) => face.charToGlyph(ch));
  const advances = glyphs.map(
    (glyph, i) =>
      (glyph.advanceWidth || 0) +
      (i + 1 < glyphs.length ? face.getKerningValue(glyph, glyphs[i + 1]) : 0),
  );
  const units = advances.reduce((sum, adv) => sum + adv, 0);
  return { glyphs, advances, units };
}

function textPath(text, x, baseline, size, color, face, maxWidth) {
  const { glyphs, advances, units } = glyphRun(text, face);
  const fittedSize = maxWidth
    ? Math.min(size, (maxWidth * face.unitsPerEm) / Math.max(units, 1))
    : size;
  let cursor = x;
  const d = glyphs
    .map((glyph, i) => {
      const outline = glyph.getPath(cursor, baseline, fittedSize).toPathData(2);
      cursor += (advances[i] * fittedSize) / face.unitsPerEm;
      return outline;
    })
    .join("");
  return `<path fill="${color}" d="${d}"/>`;
}

function buildSocialSvg(width, height, inset = 0) {
  const innerW = width - inset * 2;
  const innerH = height - inset * 2;
  const padX = Math.round(innerW * 0.06);
  const logoSize = Math.round(Math.min(innerH * 0.24, 132));
  const logoW = logoSize;
  const logoH = Math.round((logoSize * LOGO_HEIGHT) / LOGO_WIDTH);
  const titleX = padX + logoW + 28;
  const contentW = innerW - padX * 2;
  const topY = Math.round(innerH * 0.14);
  const titleBaseline = topY + Math.round(logoH * 0.78);
  const subtitleBaseline = titleBaseline + 64;
  const providersBaseline = subtitleBaseline + 44;
  const panelY = providersBaseline + 42;
  const panelH = Math.min(182, innerH - panelY - Math.round(innerH * 0.09));
  const codeSize = innerW < 1150 ? 22 : 24;
  const codeX = padX + 28;
  const line1Y = panelY + Math.round(panelH * 0.34);
  const line2Y = panelY + Math.round(panelH * 0.71);
  const snippet1A = '<o-embed url="';
  const snippet1B = "https://youtu.be/Bd8_vO5zrjo";
  const snippet1C = '"></o-embed>';
  const monoAdvance =
    (codeSize * monoRegular.charToGlyph("M").advanceWidth) /
    monoRegular.unitsPerEm;

  const innerSvg = `<svg x="${inset}" y="${inset}" width="${innerW}" height="${innerH}" viewBox="0 0 ${innerW} ${innerH}">
    <svg x="${padX}" y="${topY}" width="${logoW}" height="${logoH}" viewBox="0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}">
      ${GRAD_DEF}
      ${logoGroupMarkup(false)}
    </svg>
    ${textPath("social-embed", titleX, titleBaseline, 72, FG, sansBold, innerW - titleX - padX)}
    ${textPath("Turn media URLs into video IDs, embed URLs, or <o-embed> players.", padX, subtitleBaseline, 30, FG, sansRegular, contentW)}
    ${textPath("YouTube  ·  Vimeo  ·  Spotify  ·  Loom  ·  Wistia  ·  EdPuzzle  ·  DailyMotion", padX, providersBaseline, 21, MUTED, sansRegular, contentW)}
    <rect x="${padX}" y="${panelY}" width="${contentW}" height="${panelH}" rx="12" fill="${PANEL_BG}" stroke="${CARD_BORDER}" stroke-width="2"/>
    ${textPath(snippet1A, codeX, line1Y, codeSize, INDIGO_TEXT, monoRegular)}
    ${textPath(snippet1B, codeX + snippet1A.length * monoAdvance, line1Y, codeSize, ORANGE_TEXT, monoRegular)}
    ${textPath(snippet1C, codeX + (snippet1A.length + snippet1B.length) * monoAdvance, line1Y, codeSize, INDIGO_TEXT, monoRegular)}
    ${textPath('convertUrlToEmbedUrl("https://youtu.be/Bd8_vO5zrjo")', codeX, line2Y, codeSize - 1, MUTED, monoRegular, contentW - 56)}
  </svg>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    <rect width="${width}" height="${height}" fill="${CARD_BG}"/>
    ${innerSvg}
  </svg>`;
}

const manifest = {
  background_color: LIGHT_BG,
  display: "standalone",
  icons: [
    {
      purpose: "any",
      sizes: "192x192",
      src: "/logo-192.png",
      type: "image/png",
    },
    {
      purpose: "maskable",
      sizes: "192x192",
      src: "/maskable-192.png",
      type: "image/png",
    },
    {
      purpose: "any",
      sizes: "512x512",
      src: "/logo-512.png",
      type: "image/png",
    },
    {
      purpose: "maskable",
      sizes: "512x512",
      src: "/maskable-512.png",
      type: "image/png",
    },
  ],
  id: "/",
  name: "social-embed",
  scope: "/",
  short_name: "social-embed",
  start_url: "/",
  theme_color: BRAND_PRIMARY,
};

const browserConfig = `<?xml version="1.0" encoding="utf-8"?><browserconfig><msapplication><tile><square150x150logo src="/mstile-150.png"/><square310x310logo src="/mstile-310.png"/><TileColor>${BRAND_PRIMARY}</TileColor></tile></msapplication></browserconfig>\n`;

await mkdir(publicDir, { recursive: true });
await writeFile(path.join(publicDir, "logo.svg"), squareLogoSvg);
await writeFile(path.join(publicDir, "safari-pinned-tab.svg"), pinnedTabSvg);
await writeFile(
  path.join(publicDir, "favicon.ico"),
  await buildFaviconIco(squareLogoSvg),
);
await writeFile(
  path.join(publicDir, "site.webmanifest"),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
await writeFile(path.join(publicDir, "browserconfig.xml"), browserConfig);

for (const size of [32, 192, 512]) {
  await writeFile(
    path.join(publicDir, `logo-${size}.png`),
    await rasterSquare(squareLogoSvg, size),
  );
}

await writeFile(
  path.join(publicDir, "apple-touch-icon.png"),
  await opaqueIcon(squareLogoSvg, 180, LIGHT_BG, 0.78),
);
for (const size of [192, 512]) {
  // 0.60 width keeps all corners of the 1.469:1 mark inside W3C's 0.4*size maskable circle.
  await writeFile(
    path.join(publicDir, `maskable-${size}.png`),
    await opaqueIcon(squareLogoSvg, size, LIGHT_BG, 0.6),
  );
}
for (const size of [150, 310]) {
  await writeFile(
    path.join(publicDir, `mstile-${size}.png`),
    await opaqueIcon(squareLogoSvg, size, LIGHT_BG, 0.72),
  );
}

for (const [name, width, height, inset] of [
  ["opengraph", 1200, 630, 0],
  ["twitter", 1200, 600, 0],
  ["github-social", 1280, 640, 80],
]) {
  const image = sharp(
    Buffer.from(buildSocialSvg(width, height, inset)),
  ).removeAlpha();
  await writeFile(
    path.join(publicDir, `${name}.png`),
    await image.clone().png({ compressionLevel: 9 }).toBuffer(),
  );
  if (name === "opengraph") {
    await writeFile(
      path.join(publicDir, `${name}.jpg`),
      await image
        .clone()
        .jpeg({ chromaSubsampling: "4:4:4", quality: 92 })
        .toBuffer(),
    );
  }
}

console.log("Generated brand assets in packages/site/public/");
