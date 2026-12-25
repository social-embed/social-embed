// Packs @social-embed/lib and @social-embed/wc once, then installs and runs
// each consumer example inside an isolated temporary directory so root
// node_modules, tsconfig.json, and pnpm-workspace.yaml cannot leak in.
//
// Usage: node scripts/test-consumers.mjs [--integrations] [--only <name>] [--bun-only]
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  CORE_CONSUMER_FIXTURES,
  INTEGRATION_EXAMPLES,
  packWorkspaceTarballs,
  stageExampleFixture,
} from "./examples-manifest.mjs";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "..");

const { values } = parseArgs({
  options: {
    "bun-only": { type: "boolean", default: false },
    integrations: { type: "boolean", default: false },
    only: { type: "string" },
  },
});

const nodeParts = process.versions.node.split(".").map(Number);
const supportsJestRequireEsm =
  nodeParts[0] > 24 || (nodeParts[0] === 24 && nodeParts[1] >= 9);

function hasCommand(cmd) {
  try {
    execFileSync(cmd, ["--version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

const allFixtures = [
  ...CORE_CONSUMER_FIXTURES.map((f) => ({ ...f, isIntegration: false })),
  ...INTEGRATION_EXAMPLES.map((f) => ({ ...f, isIntegration: true })),
];

const selected = allFixtures.filter((fixture) => {
  if (values["bun-only"]) return fixture.bun;
  if (values.only) return fixture.name === values.only;
  if (values.integrations) return fixture.isIntegration;
  return !fixture.isIntegration;
});

if (selected.length === 0) {
  console.error("No matching consumer fixtures found.");
  process.exit(1);
}

const tarballDir = mkdtempSync(path.join(os.tmpdir(), "se-tarballs-"));
try {
  console.log("Packing @social-embed/lib and @social-embed/wc...");
  const { libTgz, wcTgz } = packWorkspaceTarballs(repoRoot, tarballDir);

  const bunAvailable = hasCommand("bun");
  const runResults = [];

  for (const fixture of selected) {
    if (fixture.minNode === "24.9" && !supportsJestRequireEsm) {
      console.log(
        `SKIP ${fixture.name} (Node ${process.versions.node} < 24.9; require(esm) in Jest needs Node >= 24.9)`,
      );
      runResults.push({ name: fixture.name, status: "SKIP" });
      continue;
    }

    const srcDir = path.join(repoRoot, "examples", fixture.name);
    const workDir = mkdtempSync(
      path.join(os.tmpdir(), `se-consumer-${fixture.name}-`),
    );
    try {
      stageExampleFixture({
        allowBuilds: fixture.allowBuilds,
        libTgz,
        srcDir,
        wcTgz,
        workDir,
      });

      console.log(`\n=== consumer: ${fixture.name} ===`);
      if (values["bun-only"]) {
        if (!bunAvailable) {
          throw new Error("bun is not installed on PATH");
        }
        execFileSync("bun", ["install"], { cwd: workDir, stdio: "inherit" });
        execFileSync("bun", ["run", "test:bun"], {
          cwd: workDir,
          stdio: "inherit",
        });
      } else {
        execFileSync("pnpm", ["install", "--prefer-offline"], {
          cwd: workDir,
          stdio: "inherit",
        });
        if (fixture.isIntegration) {
          execFileSync("pnpm", ["run", "build"], {
            cwd: workDir,
            stdio: "inherit",
          });
        }
        execFileSync("pnpm", ["run", "test"], {
          cwd: workDir,
          stdio: "inherit",
        });
        if (fixture.bun && bunAvailable) {
          execFileSync("bun", ["run", "test:bun"], {
            cwd: workDir,
            stdio: "inherit",
          });
        }
      }
      console.log(`PASS ${fixture.name}`);
      runResults.push({ name: fixture.name, status: "PASS" });
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  }

  console.log("\nConsumer summary:");
  for (const r of runResults) {
    console.log(`  ${r.status} ${r.name}`);
  }
} finally {
  rmSync(tarballDir, { recursive: true, force: true });
}
