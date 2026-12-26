// Builds standalone integration examples against local @social-embed/{lib,wc}
// tarballs with EMBED_BASE=/examples-embed/<name>/ and copies each built dist/
// into packages/site/.examples-embed/<name>/ without touching sibling outputs.
//
// Usage: node scripts/build-examples-embed.mjs [--only <name>]
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  INTEGRATION_EXAMPLES,
  packWorkspaceTarballs,
  stageEmbedOutput,
  stageExampleFixture,
} from "./examples-manifest.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "..");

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

      const targetDir = stageEmbedOutput({
        builtDir: path.join(workDir, example.distDir),
        repoRoot,
        slug: example.slug,
      });
      console.log(`Staged ${example.name} -> ${targetDir}`);
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  }
} finally {
  rmSync(tarballDir, { recursive: true, force: true });
}
