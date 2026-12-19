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

interface ApiModelMember {
  description?: string;
  examples?: string[];
  name: string;
  returns?: string;
  throws?: string;
}

interface ApiModelSubset {
  lib: {
    exports: Array<{
      examples: string[];
      members?: ApiModelMember[];
      name: string;
      returns?: string;
      summary?: string;
      throws?: string;
    }>;
  };
  wc: {
    attributes: Array<{
      description?: string;
      examples?: string[];
      name: string;
    }>;
    examples?: string[];
    methods: Array<{
      description?: string;
      examples?: string[];
      name: string;
      returns?: string;
      throws?: string;
    }>;
    properties?: Array<{
      description?: string;
      examples?: string[];
      name: string;
    }>;
    summary?: string;
  };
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
const attrErrors: string[] = [];

function checkHtmlEmbedAttrs(html: string, sourceLabel: string): void {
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
      attrErrors.push(
        `${sourceLabel}: unknown <o-embed> attribute "${attrName}"`,
      );
    }
  }
}

function autoImportLib(raw: string, fallbackName?: string): string {
  if (/\bfrom\s+["']@social-embed\/lib["']/.test(raw)) return raw;
  const used = [...libExportNames].filter((name) =>
    new RegExp(`\\b${name}\\b`).test(raw),
  );
  if (used.length === 0 && fallbackName && libExportNames.has(fallbackName)) {
    used.push(fallbackName);
  }
  if (used.length === 0) return raw;
  return `import { ${used.join(", ")} } from "@social-embed/lib";\n${raw}`;
}

function collectFencedFromProse(
  prose: string | undefined,
  labelPrefix: string,
  fallbackLibName?: string,
): void {
  if (!prose) return;
  let idx = 0;
  for (const fence of prose.matchAll(/```([a-zA-Z]*)\n([\s\S]*?)```/g)) {
    const lang = (fence[1] ?? "").toLowerCase();
    const body = (fence[2] ?? "").trim();
    if (!body) continue;
    idx += 1;
    if (lang === "html") {
      checkHtmlEmbedAttrs(body, `${labelPrefix}#fence-${idx}`);
    } else if (
      (lang === "ts" ||
        lang === "typescript" ||
        lang === "js" ||
        lang === "javascript") &&
      !body.includes("@social-embed/wc")
    ) {
      examples.push({
        code: autoImportLib(body, fallbackLibName),
        label: `${labelPrefix}#fence-${idx}`,
        runnable: true,
      });
    }
  }
}

/**
 * Turns lines ending in `// => <expected>` into `assert.deepStrictEqual(...)`
 * calls so doctests verify return values, not only exit code 0.
 */
function transformDoctestAssertions(code: string): string {
  return code
    .split("\n")
    .map((line) => {
      const m =
        /^(\s*)(.+?)\s*;\s*\/\/\s*=>\s*(.+?)\s*$/.exec(line) ??
        /^(\s*)(.+?)\s+\/\/\s*=>\s*(.+?)\s*$/.exec(line);
      if (!m) return line;
      const [, indent, expr, expected] = m;
      if (/^(?:const|let|var|import|export|if|for|while|return)\b/.test(expr)) {
        return line;
      }
      return `${indent}assert.deepStrictEqual((${expr}), (${expected}));`;
    })
    .join("\n");
}

// 1. Collect @example blocks and prose fences from @social-embed/lib exports & members.
for (const exp of model.lib.exports) {
  for (let i = 0; i < exp.examples.length; i += 1) {
    examples.push({
      code: autoImportLib(exp.examples[i], exp.name),
      label: `lib:${exp.name}#${i + 1}`,
      runnable: true,
    });
  }
  collectFencedFromProse(exp.summary, `lib:${exp.name}`, exp.name);
  collectFencedFromProse(exp.returns, `lib:${exp.name}@returns`, exp.name);
  collectFencedFromProse(exp.throws, `lib:${exp.name}@throws`, exp.name);
  for (const member of exp.members ?? []) {
    const memberExamples = member.examples ?? [];
    for (let i = 0; i < memberExamples.length; i += 1) {
      examples.push({
        code: autoImportLib(memberExamples[i], exp.name),
        label: `lib:${exp.name}.${member.name}#${i + 1}`,
        runnable: true,
      });
    }
    collectFencedFromProse(
      member.description,
      `lib:${exp.name}.${member.name}`,
      exp.name,
    );
  }
}

// 1b. Collect WC JSDoc HTML/TS examples.
for (const raw of model.wc.examples ?? []) {
  checkHtmlEmbedAttrs(raw, "wc:OEmbedElement");
}
collectFencedFromProse(model.wc.summary, "wc:OEmbedElement");
for (const attr of model.wc.attributes) {
  for (const raw of attr.examples ?? []) {
    checkHtmlEmbedAttrs(raw, `wc:attr:${attr.name}`);
  }
  collectFencedFromProse(attr.description, `wc:attr:${attr.name}`);
}
for (const prop of model.wc.properties ?? []) {
  for (const raw of prop.examples ?? []) {
    checkHtmlEmbedAttrs(raw, `wc:prop:${prop.name}`);
  }
  collectFencedFromProse(prop.description, `wc:prop:${prop.name}`);
}
for (const method of model.wc.methods) {
  for (const raw of method.examples ?? []) {
    checkHtmlEmbedAttrs(raw, `wc:method:${method.name}`);
  }
  collectFencedFromProse(method.description, `wc:method:${method.name}`);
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

for (const file of docFiles) {
  const content = readFileSync(file, "utf8");
  const rel = path.relative(repoRoot, file).replaceAll("\\", "/");
  for (const fence of content.matchAll(/```html[^\n]*\n([\s\S]*?)```/g)) {
    checkHtmlEmbedAttrs(fence[1] ?? "", rel);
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
    `import assert from "node:assert/strict";`,
    `import * as lib from ${JSON.stringify(`file://${libDist}`)};`,
    `const origLog = console.log;`,
    `const results = [];`,
  ];
  for (const ex of examples) {
    if (!ex.runnable) continue;
    const stripped = transformDoctestAssertions(
      ex.code
        .replaceAll(
          /^import[\s\S]*?from\s+["']@social-embed\/lib["'];?\s*$/gm,
          "",
        )
        .trim(),
    );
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
