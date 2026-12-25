// Stages one standalone example with fresh local @social-embed/{lib,wc}
// tarballs and runs its native dev server interactively on localhost.
//
// Usage: node scripts/dev-example.mjs <name>
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  INTEGRATION_EXAMPLES,
  packWorkspaceTarballs,
  stageExampleFixture,
} from "./examples-manifest.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "..");

const name = process.argv.slice(2).find((arg) => arg !== "--");
const example = INTEGRATION_EXAMPLES.find((entry) => entry.name === name);
if (!example) {
  const valid = INTEGRATION_EXAMPLES.map((entry) => entry.name).join(", ");
  console.error(`Usage: node scripts/dev-example.mjs <${valid}>`);
  process.exit(1);
}

const workDir = path.join(os.tmpdir(), `se-dev-example-${example.name}`);
const tarballDir = path.join(workDir, ".tarballs");
rmSync(workDir, { recursive: true, force: true });
mkdirSync(tarballDir, { recursive: true });

try {
  console.log(`Packing local packages for ${example.name}...`);
  const { libTgz, wcTgz } = packWorkspaceTarballs(repoRoot, tarballDir);
  stageExampleFixture({
    allowBuilds: example.allowBuilds,
    libTgz,
    srcDir: path.join(repoRoot, "examples", example.name),
    wcTgz,
    workDir,
  });

  console.log(`Installing dependencies in ${workDir}...`);
  execFileSync("pnpm", ["install", "--prefer-offline"], {
    cwd: workDir,
    stdio: "inherit",
  });
} catch (error) {
  rmSync(workDir, { recursive: true, force: true });
  throw error;
}

console.log(`Starting ${example.name} dev server...`);
const child = spawn("pnpm", ["run", "dev"], {
  cwd: workDir,
  stdio: "inherit",
});

child.on("exit", (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
process.on("SIGINT", () => child.kill("SIGINT"));
process.on("SIGTERM", () => child.kill("SIGTERM"));
