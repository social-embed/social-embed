// Packs @social-embed/lib and @social-embed/wc once, then installs and runs
// each consumer example inside an isolated temporary directory so root
// node_modules, tsconfig.json, and pnpm-workspace.yaml cannot leak in.
//
// Usage: node scripts/test-consumers.mjs [--integrations] [--stage-embed] [--only <name>] [--exclude <csv>] [--bun-only] [--node-only] [--concurrency <n>]
import { execFile, execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, promisify } from "node:util";
import {
  CORE_CONSUMER_FIXTURES,
  INTEGRATION_EXAMPLES,
  packWorkspaceTarballs,
  stageEmbedOutput,
  stageExampleFixture,
} from "./examples-manifest.mjs";

const execFileAsync = promisify(execFile);
const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "..");

const { values } = parseArgs({
  options: {
    "bun-only": { type: "boolean", default: false },
    concurrency: { type: "string" },
    exclude: { type: "string" },
    integrations: { type: "boolean", default: false },
    "node-only": { type: "boolean", default: false },
    only: { type: "string" },
    "stage-embed": { type: "boolean", default: false },
  },
});

if (values["stage-embed"] && (!values.integrations || values["bun-only"])) {
  console.error(
    "--stage-embed requires --integrations (and cannot use --bun-only).",
  );
  process.exit(1);
}

const excludedNames = new Set(
  (values.exclude ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);

const NODE_INDEPENDENT_FIXTURES = new Set([
  "browser-esm",
  "typescript-matrix",
  "vitest-browser",
]);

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

const parsedConcurrency = values.concurrency
  ? Number.parseInt(values.concurrency, 10)
  : Math.min(4, os.availableParallelism());
const concurrency = Number.isFinite(parsedConcurrency)
  ? Math.max(1, parsedConcurrency)
  : 1;

const allFixtures = [
  ...CORE_CONSUMER_FIXTURES.map((f) => ({ ...f, isIntegration: false })),
  ...INTEGRATION_EXAMPLES.map((f) => ({ ...f, isIntegration: true })),
];

const selected = allFixtures.filter((fixture) => {
  if (excludedNames.has(fixture.name)) return false;
  if (values["bun-only"]) return fixture.bun;
  if (values.only) return fixture.name === values.only;
  if (values.integrations) return fixture.isIntegration;
  if (values["node-only"]) {
    return (
      !fixture.isIntegration && !NODE_INDEPENDENT_FIXTURES.has(fixture.name)
    );
  }
  return !fixture.isIntegration;
});

if (selected.length === 0) {
  console.error("No matching consumer fixtures found.");
  process.exit(1);
}

async function runBuffered(cmd, args, cwd, log, env) {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, {
      cwd,
      env: env ? { ...process.env, ...env } : process.env,
      maxBuffer: 10 * 1024 * 1024,
    });
    if (stdout) log.push(stdout.trimEnd());
    if (stderr) log.push(stderr.trimEnd());
  } catch (err) {
    if (err.stdout) log.push(String(err.stdout).trimEnd());
    if (err.stderr) log.push(String(err.stderr).trimEnd());
    throw err;
  }
}

const tarballDir = mkdtempSync(path.join(os.tmpdir(), "se-tarballs-"));
try {
  console.log("Packing @social-embed/lib and @social-embed/wc...");
  const { libTgz, wcTgz } = packWorkspaceTarballs(repoRoot, tarballDir);

  const bunAvailable = hasCommand("bun");
  const runResults = Array.from({ length: selected.length });
  let nextIndex = 0;
  let firstError;

  const runFixture = async (index) => {
    const fixture = selected[index];
    if (fixture.minNode === "24.9" && !supportsJestRequireEsm) {
      console.log(
        `SKIP ${fixture.name} (Node ${process.versions.node} < 24.9; require(esm) in Jest needs Node >= 24.9)`,
      );
      runResults[index] = { name: fixture.name, status: "SKIP" };
      return;
    }

    const srcDir = path.join(repoRoot, "examples", fixture.name);
    const workDir = mkdtempSync(
      path.join(os.tmpdir(), `se-consumer-${fixture.name}-`),
    );
    const log = [`\n=== consumer: ${fixture.name} ===`];
    const startMs = Date.now();
    try {
      stageExampleFixture({
        allowBuilds: fixture.allowBuilds,
        libTgz,
        srcDir,
        wcTgz,
        workDir,
      });

      if (values["bun-only"]) {
        if (!bunAvailable) {
          throw new Error("bun is not installed on PATH");
        }
        await runBuffered("bun", ["install"], workDir, log);
        await runBuffered("bun", ["run", "test:bun"], workDir, log);
      } else {
        await runBuffered(
          "pnpm",
          ["install", "--prefer-offline"],
          workDir,
          log,
        );
        if (fixture.isIntegration) {
          const embedEnv = values["stage-embed"]
            ? { EMBED_BASE: `/examples-embed/${fixture.slug}/` }
            : undefined;
          await runBuffered("pnpm", ["run", "build"], workDir, log, embedEnv);
          await runBuffered("pnpm", ["run", "test"], workDir, log, embedEnv);
          if (values["stage-embed"]) {
            const targetDir = stageEmbedOutput({
              builtDir: path.join(workDir, fixture.distDir),
              repoRoot,
              slug: fixture.slug,
            });
            log.push(`Staged ${fixture.name} -> ${targetDir}`);
          }
        } else {
          await runBuffered("pnpm", ["run", "test"], workDir, log);
        }
        if (fixture.bun && bunAvailable) {
          await runBuffered("bun", ["run", "test:bun"], workDir, log);
        }
      }
      const elapsed = ((Date.now() - startMs) / 1000).toFixed(2);
      log.push(`PASS ${fixture.name} (${elapsed}s)`);
      console.log(log.join("\n"));
      runResults[index] = { name: fixture.name, status: "PASS" };
    } catch (err) {
      const elapsed = ((Date.now() - startMs) / 1000).toFixed(2);
      log.push(`FAIL ${fixture.name} (${elapsed}s)`);
      console.error(log.join("\n"));
      firstError ??= err;
      runResults[index] = { name: fixture.name, status: "FAIL" };
    } finally {
      rmSync(workDir, { recursive: true, force: true });
    }
  };

  const workerCount = Math.min(concurrency, selected.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < selected.length) {
        const index = nextIndex;
        nextIndex += 1;
        await runFixture(index);
      }
    }),
  );

  console.log("\nConsumer summary:");
  for (const r of runResults) {
    if (r) console.log(`  ${r.status} ${r.name}`);
  }
  if (firstError !== undefined) {
    throw firstError instanceof Error
      ? firstError
      : new Error(String(firstError));
  }
} finally {
  rmSync(tarballDir, { recursive: true, force: true });
}
