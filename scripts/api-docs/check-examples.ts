import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../..");
const modelPath = path.join(repoRoot, "packages/site/src/data/api-model.json");

interface ApiModelSubset {
  lib: { exports: Array<{ examples: string[]; name: string }> };
  wc: { attributes: Array<{ name: string }> };
}

interface ExtractedExample {
  code: string;
  label: string;
  runnable: boolean;
}

const model = JSON.parse(readFileSync(modelPath, "utf8")) as ApiModelSubset;
const libExportNames = new Set(model.lib.exports.map((e) => e.name));
const wcAttrNames = new Set(model.wc.attributes.map((a) => a.name));
const allowedGlobalAttrs = new Set([
  "class",
  "id",
  "style",
  "role",
  "tabindex",
  "slot",
]);

const examples: ExtractedExample[] = [];

// 1. Collect @example blocks from @social-embed/lib exports.
for (const exp of model.lib.exports) {
  for (let i = 0; i < exp.examples.length; i += 1) {
    const raw = exp.examples[i];
    const hasImport = /\bfrom\s+["']@social-embed\/lib["']/.test(raw);
    const code = hasImport
      ? raw
      : `import { ${exp.name} } from "@social-embed/lib";\n${raw}`;
    examples.push({
      code,
      label: `lib:${exp.name}#${i + 1}`,
      runnable: true,
    });
  }
}

// 2. Collect README + docs HTML `<o-embed>` attribute validation.
function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkFiles(full));
    else if (/\.(md|mdx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const docFiles = [
  path.join(repoRoot, "README.md"),
  path.join(repoRoot, "packages/wc/README.md"),
  ...walkFiles(path.join(repoRoot, "packages/site/src/content/docs")),
];

const attrErrors: string[] = [];
for (const file of docFiles) {
  const content = readFileSync(file, "utf8");
  const rel = path.relative(repoRoot, file).replaceAll("\\", "/");
  for (const fence of content.matchAll(/```html[^\n]*\n([\s\S]*?)```/g)) {
    const html = fence[1] ?? "";
    for (const tag of html.matchAll(/<o-embed\b([^>]*)>/g)) {
      const attrs = tag[1] ?? "";
      for (const attr of attrs.matchAll(
        /\s([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?/g,
      )) {
        const attrName = (attr[1] ?? "").toLowerCase();
        if (
          !attrName ||
          attrName.startsWith("data-") ||
          attrName.startsWith("aria-") ||
          attrName.startsWith("on") ||
          allowedGlobalAttrs.has(attrName) ||
          wcAttrNames.has(attrName)
        ) {
          continue;
        }
        attrErrors.push(`${rel}: unknown <o-embed> attribute "${attrName}"`);
      }
    }
  }
}

if (attrErrors.length > 0) {
  console.error(attrErrors.join("\n"));
  process.exit(1);
}

// 3. Collect runnable @social-embed/lib fenced blocks from README.md (and skip JSX/framework snippets).
const readmeContent = readFileSync(path.join(repoRoot, "README.md"), "utf8");
let readmeIdx = 0;
for (const fence of readmeContent.matchAll(
  /```(?:js|javascript|ts|typescript)\n([\s\S]*?)```/g,
)) {
  const code = (fence[1] ?? "").trim();
  if (!code.includes("@social-embed/lib")) continue;
  readmeIdx += 1;
  examples.push({
    code,
    label: `README.md#${readmeIdx}`,
    runnable: true,
  });
}

// 4. Typecheck + execute extracted lib examples in a temp workspace dir.
const tmpDir = mkdtempSync(path.join(os.tmpdir(), "social-embed-doc-ex-"));
try {
  const libEntry = path
    .join(repoRoot, "packages/lib/src/index.ts")
    .replaceAll("\\", "/");
  const libDist = path
    .join(repoRoot, "packages/lib/dist/lib.js")
    .replaceAll("\\", "/");
  const fileNames: string[] = [];

  for (let i = 0; i < examples.length; i += 1) {
    const ex = examples[i];
    const fileName = path.join(tmpDir, `example_${i}.ts`);
    const sf = ts.createSourceFile(
      fileName,
      ex.code,
      ts.ScriptTarget.ES2022,
      true,
    );
    const imports: string[] = [];
    const bodyLines: string[] = [];
    for (const stmt of sf.statements) {
      const txt = stmt.getText(sf);
      if (ts.isImportDeclaration(stmt)) {
        // Ensure referenced lib identifiers actually exist when imported from @social-embed/lib.
        imports.push(txt);
      } else {
        bodyLines.push(txt);
      }
    }
    const wrapped = `${imports.join("\n")}\nexport function run() {\n${bodyLines.join("\n")}\n}\n`;
    writeFileSync(fileName, wrapped);
    fileNames.push(fileName);
  }

  writeFileSync(
    path.join(tmpDir, "tsconfig.json"),
    JSON.stringify(
      {
        compilerOptions: {
          module: "ESNext",
          moduleResolution: "bundler",
          noEmit: true,
          paths: { "@social-embed/lib": [libEntry] },
          skipLibCheck: true,
          strict: true,
          target: "ES2022",
        },
        include: ["./example_*.ts"],
      },
      null,
      2,
    ),
  );

  const tscBin = path.join(repoRoot, "node_modules/.bin/tsc");
  try {
    execFileSync(
      tscBin,
      ["-p", path.join(tmpDir, "tsconfig.json"), "--pretty", "false"],
      {
        encoding: "utf8",
        stdio: "pipe",
      },
    );
  } catch (error) {
    const err = error as { stdout?: string; stderr?: string };
    console.error(
      "Doc example typecheck failed:\n",
      err.stdout ?? "",
      err.stderr ?? "",
    );
    process.exit(1);
  }

  // Execute runnable examples against built dist/lib.js using Node (silencing console.log).
  const runnerPath = path.join(tmpDir, "run.mjs");
  const lines = [
    `import * as lib from ${JSON.stringify(`file://${libDist}`)};`,
    `const origLog = console.log;`,
    `const results = [];`,
  ];
  for (const ex of examples) {
    if (!ex.runnable) continue;
    const stripped = ex.code
      .replaceAll(
        /^import[\s\S]*?from\s+["']@social-embed\/lib["'];?\s*$/gm,
        "",
      )
      .trim();
    const destructured = [...libExportNames].join(", ");
    lines.push(
      `{\n  const { ${destructured} } = lib;\n  const logs = [];\n  console.log = (...a) => logs.push(a);\n  try {\n${stripped}\n  } finally {\n    console.log = origLog;\n  }\n  results.push({ label: ${JSON.stringify(ex.label)}, count: logs.length });\n}`,
    );
  }
  lines.push(`console.log("EXEC_OK:" + results.length);`);
  writeFileSync(runnerPath, lines.join("\n"));

  const execOut = execFileSync(process.execPath, [runnerPath], {
    encoding: "utf8",
    stdio: "pipe",
  });
  if (!execOut.includes("EXEC_OK:")) {
    console.error("Unexpected example runner output:", execOut);
    process.exit(1);
  }
  console.log(
    `doc-examples check: ok (${examples.length} TS examples typechecked & executed, ${docFiles.length} doc files checked for <o-embed> attrs)`,
  );
} finally {
  rmSync(tmpDir, { force: true, recursive: true });
}
