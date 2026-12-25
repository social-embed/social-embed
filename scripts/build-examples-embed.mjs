// Builds standalone integration examples against local @social-embed/{lib,wc}
// tarballs with EMBED_BASE=/examples-embed/<name>/ and copies each built dist/
// into packages/site/.examples-embed/<name>/ without touching sibling outputs.
//
// Usage: node scripts/build-examples-embed.mjs [--only <name>]
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  INTEGRATION_EXAMPLES,
  packWorkspaceTarballs,
  stageExampleFixture,
} from "./examples-manifest.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "..");
const stageRoot = path.join(repoRoot, "packages", "site", ".examples-embed");

const { values } = parseArgs({
  options: {
    only: { type: "string" },
  },
});

const selected = INTEGRATION_EXAMPLES.filter((example) =>
  values.only ? example.name === values.only : true,
);

if (selected.length === 0) {
  console.error(`No matching integration example: ${values.only}`);
  process.exit(1);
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

mkdirSync(stageRoot, { recursive: true });
const tarballDir = mkdtempSync(path.join(os.tmpdir(), "se-embed-tarballs-"));
try {
  console.log("Packing @social-embed/lib and @social-embed/wc...");
  const { libTgz, wcTgz } = packWorkspaceTarballs(repoRoot, tarballDir);

  for (const example of selected) {
    const srcDir = path.join(repoRoot, "examples", example.name);
    const workDir = mkdtempSync(
      path.join(os.tmpdir(), `se-embed-${example.name}-`),
    );
    try {
      stageExampleFixture({
        allowBuilds: example.allowBuilds,
        libTgz,
        srcDir,
        wcTgz,
        workDir,
      });

      const embedBase = `/examples-embed/${example.slug}/`;
      console.log(
        `\n=== build example embed: ${example.name} (${embedBase}) ===`,
      );
      execFileSync("pnpm", ["install", "--prefer-offline"], {
        cwd: workDir,
        stdio: "inherit",
      });
      execFileSync("pnpm", ["run", "build"], {
        cwd: workDir,
        env: { ...process.env, EMBED_BASE: embedBase },
        stdio: "inherit",
      });

      const builtDir = path.join(workDir, example.distDir);
      const targetDir = path.join(stageRoot, example.slug);
      rmSync(targetDir, { recursive: true, force: true });
      cpSync(builtDir, targetDir, { recursive: true });
      injectNoIndex(targetDir);
      console.log(`Staged ${example.name} -> ${targetDir}`);
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  }
} finally {
  rmSync(tarballDir, { recursive: true, force: true });
}
