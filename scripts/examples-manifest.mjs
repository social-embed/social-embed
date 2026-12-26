import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

/**
 * Shared fixture registry and tarball staging helpers for consumer tests,
 * embedded site sub-builds, and local example dev servers.
 */
export const CORE_CONSUMER_FIXTURES = [
  { name: "node-and-bun", bun: true },
  { name: "vitest-jsdom" },
  { name: "vitest-happy-dom" },
  { name: "vitest-browser" },
  { name: "jest-esm" },
  { name: "jest-cjs-babel" },
  { name: "jest-cjs-require-esm", minNode: "24.9" },
  { name: "typescript-matrix" },
  { name: "browser-esm" },
];

export const INTEGRATION_EXAMPLES = [
  {
    name: "astro",
    slug: "astro",
    distDir: "dist",
    allowBuilds: {
      esbuild: true,
      sharp: true,
    },
  },
  {
    name: "tiptap",
    slug: "tiptap",
    distDir: "dist",
    allowBuilds: {
      esbuild: true,
    },
  },
  {
    name: "quill",
    slug: "quill",
    distDir: "dist",
    allowBuilds: {
      esbuild: true,
    },
  },
  {
    name: "lexical",
    slug: "lexical",
    distDir: "dist",
    allowBuilds: {
      esbuild: true,
    },
  },
];

export function packWorkspaceTarballs(repoRoot, tarballDir) {
  const libTgz = path.join(tarballDir, "social-embed-lib.tgz");
  const wcTgz = path.join(tarballDir, "social-embed-wc.tgz");

  execFileSync(
    "pnpm",
    ["--filter", "@social-embed/lib", "pack", "--out", libTgz],
    { cwd: repoRoot, stdio: "inherit" },
  );
  execFileSync(
    "pnpm",
    ["--filter", "@social-embed/wc", "pack", "--out", wcTgz],
    { cwd: repoRoot, stdio: "inherit" },
  );

  return { libTgz, wcTgz };
}

function injectNoIndex(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      injectNoIndex(fullPath);
      continue;
    }
    if (!entry.name.endsWith(".html")) continue;
    const html = readFileSync(fullPath, "utf8");
    if (/name=["']robots["']/i.test(html)) continue;
    const tag = '<meta name="robots" content="noindex, nofollow" />';
    const updated = html.includes("</head>")
      ? html.replace("</head>", `  ${tag}\n  </head>`)
      : `${tag}\n${html}`;
    writeFileSync(fullPath, updated, "utf8");
  }
}

export function stageEmbedOutput({ builtDir, repoRoot, slug }) {
  const stageRoot = path.join(repoRoot, "packages", "site", ".examples-embed");
  const targetDir = path.join(stageRoot, slug);
  mkdirSync(stageRoot, { recursive: true });
  rmSync(targetDir, { recursive: true, force: true });
  cpSync(builtDir, targetDir, { recursive: true });
  injectNoIndex(targetDir);
  return targetDir;
}

export function stageExampleFixture({
  srcDir,
  workDir,
  libTgz,
  wcTgz,
  allowBuilds = {},
}) {
  cpSync(srcDir, workDir, {
    recursive: true,
    filter: (src) => {
      const base = path.basename(src);
      return base !== "node_modules" && base !== "dist" && base !== ".astro";
    },
  });

  const pkgPath = path.join(workDir, "package.json");
  const pkg = JSON.parse(readFileSync(pkgPath, "utf8"));
  if (pkg.dependencies?.["@social-embed/lib"]) {
    pkg.dependencies["@social-embed/lib"] = `file:${libTgz}`;
  }
  if (pkg.dependencies?.["@social-embed/wc"]) {
    pkg.dependencies["@social-embed/wc"] = `file:${wcTgz}`;
  }
  pkg.overrides = {
    ...pkg.overrides,
    "@social-embed/lib": `file:${libTgz}`,
  };
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`, "utf8");

  const mergedAllowBuilds = {
    "@parcel/watcher": false,
    ...allowBuilds,
  };
  const allowBuildLines = Object.entries(mergedAllowBuilds)
    .map(([key, value]) => `  ${JSON.stringify(key)}: ${value}`)
    .join("\n");

  writeFileSync(
    path.join(workDir, "pnpm-workspace.yaml"),
    `overrides:\n  "@social-embed/lib": "file:${libTgz}"\nallowBuilds:\n${allowBuildLines}\n`,
    "utf8",
  );
}
