// Packs @social-embed/lib and @social-embed/wc once, then installs and runs
// each consumer example inside an isolated temporary directory so root
// node_modules, tsconfig.json, and pnpm-workspace.yaml cannot leak in.
//
// Usage: node scripts/test-consumers.mjs [--only <name>] [--bun-only]
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "..");

const { values } = parseArgs({
  options: {
    "bun-only": { type: "boolean", default: false },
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

const fixtures = [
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

const selected = fixtures.filter((fixture) => {
  if (values["bun-only"]) return fixture.bun;
  if (values.only) return fixture.name === values.only;
  return true;
});

if (selected.length === 0) {
  console.error("No matching consumer fixtures found.");
  process.exit(1);
}

const tarballDir = mkdtempSync(path.join(os.tmpdir(), "se-tarballs-"));
try {
  const libTgz = path.join(tarballDir, "social-embed-lib.tgz");
  const wcTgz = path.join(tarballDir, "social-embed-wc.tgz");

  console.log("Packing @social-embed/lib and @social-embed/wc...");
  execFileSync(
    "pnpm",
    ["--filter", "@social-embed/lib", "pack", "--out", libTgz],
    {
      cwd: repoRoot,
      stdio: "inherit",
    },
  );
  execFileSync(
    "pnpm",
    ["--filter", "@social-embed/wc", "pack", "--out", wcTgz],
    {
      cwd: repoRoot,
      stdio: "inherit",
    },
  );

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
      cpSync(srcDir, workDir, { recursive: true });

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

      writeFileSync(
        path.join(workDir, "pnpm-workspace.yaml"),
        `overrides:\n  "@social-embed/lib": "file:${libTgz}"\nallowBuilds:\n  "@parcel/watcher": false\n`,
        "utf8",
      );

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
