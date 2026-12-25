// Stops a release whose tag, manifests, changelogs or tarballs disagree.
//
// node scripts/check-release.mjs [--tag v<version>] [--tarballs <dir>]
//
// RELEASE_TAG stands in for --tag, so a workflow never interpolates a ref name
// into a shell command.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

// Publish order: the wc tarball depends on the lib at this exact version.
const PACKAGES = [
  { dir: "packages/lib", name: "@social-embed/lib" },
  { dir: "packages/wc", name: "@social-embed/wc" },
];

const { values } = parseArgs({
  options: { tag: { type: "string" }, tarballs: { type: "string" } },
});
const tag = values.tag ?? process.env.RELEASE_TAG ?? "";

function collectExportTargets(exportsField) {
  const targets = [];
  if (typeof exportsField === "string") {
    targets.push(exportsField);
    return targets;
  }
  if (!exportsField || typeof exportsField !== "object") {
    return targets;
  }
  for (const value of Object.values(exportsField)) {
    targets.push(...collectExportTargets(value));
  }
  return targets;
}

const failures = [];
const manifests = PACKAGES.map(({ dir, name }) => {
  const manifest = JSON.parse(
    readFileSync(path.join(dir, "package.json"), "utf8"),
  );
  if (manifest.name !== name) {
    failures.push(`${dir}/package.json is named ${manifest.name}, not ${name}`);
  }
  return { dir, manifest, name };
});

const version = manifests[0].manifest.version;
for (const { dir, manifest } of manifests) {
  if (manifest.version !== version) {
    failures.push(
      `${dir}/package.json is at ${manifest.version}, but ${PACKAGES[0].dir} is at ${version}`,
    );
  }
  if (manifest.type !== "module") {
    failures.push(`${dir}/package.json must set "type": "module"`);
  }
  const rootExport = manifest.exports?.["."];
  if (!rootExport || typeof rootExport !== "object") {
    failures.push(`${dir}/package.json exports["."] must be an object`);
  } else {
    if ("require" in rootExport) {
      failures.push(`${dir}/package.json exports["."] must not define require`);
    }
    if (!rootExport.default || !rootExport.types) {
      failures.push(
        `${dir}/package.json exports["."] must define both types and default`,
      );
    }
  }
  const changelog = readFileSync(path.join(dir, "CHANGES.md"), "utf8");
  const dated = changelog
    .split("\n")
    .some(
      (line) =>
        line.startsWith(`## ${version} (`) &&
        /^\(\d{4}-\d{2}-\d{2}\)$/.test(line.slice(`## ${version} `.length)),
    );
  if (!dated) {
    failures.push(
      `${dir}/CHANGES.md has no "## ${version} (YYYY-MM-DD)" heading`,
    );
  }
}

if (tag && tag !== `v${version}`) {
  failures.push(`tag ${tag} does not match the manifests' v${version}`);
}

if (values.tarballs) {
  const tarballs = readdirSync(values.tarballs)
    .filter((file) => file.endsWith(".tgz"))
    .map((file) => {
      const tarball = path.join(values.tarballs, file);
      const tar = (...args) => execFileSync("tar", args, { encoding: "utf8" });
      return {
        file,
        files: new Set(tar("-tzf", tarball).split("\n").filter(Boolean)),
        manifest: JSON.parse(tar("-xzOf", tarball, "package/package.json")),
      };
    });

  for (const { name } of PACKAGES) {
    const packed = tarballs.filter(({ manifest }) => manifest.name === name);
    if (packed.length !== 1) {
      failures.push(`expected one tarball of ${name}, found ${packed.length}`);
      continue;
    }
    const [{ file, files, manifest }] = packed;
    if (manifest.version !== version) {
      failures.push(`${file} is at ${manifest.version}, not ${version}`);
    }
    for (const packedFile of files) {
      if (packedFile.endsWith(".umd.cjs")) {
        failures.push(`${file} must not contain legacy UMD file ${packedFile}`);
      }
      if (packedFile.endsWith(".map")) {
        failures.push(`${file} must not contain source map ${packedFile}`);
      }
      if (packedFile.includes(".test.d.ts")) {
        failures.push(
          `${file} must not contain test declaration ${packedFile}`,
        );
      }
    }
    const requiredTargets = new Set([
      ...collectExportTargets(manifest.exports),
      manifest.module,
    ]);
    for (const entry of requiredTargets) {
      if (!entry) continue;
      const normalized = path.posix.join("package", entry);
      if (!files.has(normalized)) {
        failures.push(`${file} does not contain ${entry}; was it built?`);
      }
    }
    for (const [dependency, range] of Object.entries(
      manifest.dependencies ?? {},
    )) {
      if (range.startsWith("workspace:")) {
        failures.push(`${file} depends on ${dependency} as ${range}`);
      } else if (
        PACKAGES.some((sibling) => sibling.name === dependency) &&
        range !== version
      ) {
        failures.push(
          `${file} depends on ${dependency} ${range}, not ${version}`,
        );
      }
    }
  }
}

if (failures.length > 0) {
  console.error(
    failures.map((failure) => `release check: ${failure}`).join("\n"),
  );
  process.exit(1);
}
console.log(
  `release check: ${version} agrees across ${[
    tag && "the tag",
    "the manifests",
    "the changelogs",
    values.tarballs && "the tarballs",
  ]
    .filter(Boolean)
    .join(", ")}`,
);
