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

type DocExample = string | { code: string; lang?: string };

const exampleCode = (ex: DocExample): string =>
  typeof ex === "string" ? ex : ex.code;

interface ApiModelMember {
  description?: string;
  examples?: DocExample[];
  name: string;
  remarks?: string;
  returns?: string;
  throws?: string;
}

interface ApiModelSubset {
  lib: {
    exports: Array<{
      examples: DocExample[];
      members?: ApiModelMember[];
      name: string;
      remarks?: string;
      returns?: string;
      summary?: string;
      throws?: string;
    }>;
  };
  wc: {
    attributes: Array<{
      description?: string;
      examples?: DocExample[];
      name: string;
      remarks?: string;
    }>;
    cssProps?: Array<{
      description?: string;
      examples?: DocExample[];
      name: string;
    }>;
    examples?: DocExample[];
    methods: Array<{
      description?: string;
      examples?: DocExample[];
      name: string;
      provider?: string;
      remarks?: string;
      returns?: string;
      throws?: string;
    }>;
    properties?: Array<{
      description?: string;
      examples?: DocExample[];
      name: string;
      remarks?: string;
    }>;
    remarks?: string;
    slots?: Array<{
      description?: string;
      examples?: DocExample[];
      name: string;
    }>;
    staticDefaults?: Array<{
      description?: string;
      examples?: DocExample[];
      name: string;
      provider?: string;
      remarks?: string;
    }>;
    summary?: string;
    types?: Array<{
      examples?: DocExample[];
      members?: ApiModelMember[];
      name: string;
      remarks?: string;
      summary?: string;
    }>;
  };
}

interface WcSemanticCheck {
  label: string;
  mode: "fallback" | "general" | "provider";
  provider?: string;
  url: string;
}

const wcSemanticChecks: WcSemanticCheck[] = [];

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

function checkWcExampleHtml(
  html: string,
  sourceLabel: string,
  semantic: { mode: "fallback" | "general" | "provider"; provider?: string },
): void {
  checkHtmlEmbedAttrs(html, sourceLabel);
  for (const match of html.matchAll(/<o-embed\b([^>]*)>/gi)) {
    const attrs = match[1] ?? "";
    const tagEnd = (match.index ?? 0) + match[0].length;
    if (attrs.trimEnd().endsWith("/")) {
      attrErrors.push(
        `${sourceLabel}: self-closing <o-embed /> is invalid in HTML5 (use </o-embed>)`,
      );
      continue;
    }
    const rest = html.slice(tagEnd);
    if (!/<\/o-embed\s*>/i.test(rest)) {
      attrErrors.push(`${sourceLabel}: missing closing </o-embed> tag`);
    }
    const urlMatch = /\burl\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
    const url = (urlMatch?.[1] ?? urlMatch?.[2] ?? "").trim();
    if (!url) continue;
    wcSemanticChecks.push({
      label: sourceLabel,
      mode: semantic.mode,
      provider: semantic.provider,
      url,
    });
  }
}

// 1. Collect @example blocks and prose fences from @social-embed/lib exports & members.
for (const exp of model.lib.exports) {
  for (let i = 0; i < exp.examples.length; i += 1) {
    examples.push({
      code: autoImportLib(exampleCode(exp.examples[i]), exp.name),
      label: `lib:${exp.name}#${i + 1}`,
      runnable: true,
    });
  }
  collectFencedFromProse(exp.summary, `lib:${exp.name}`, exp.name);
  collectFencedFromProse(exp.remarks, `lib:${exp.name}@remarks`, exp.name);
  collectFencedFromProse(exp.returns, `lib:${exp.name}@returns`, exp.name);
  collectFencedFromProse(exp.throws, `lib:${exp.name}@throws`, exp.name);
  for (const member of exp.members ?? []) {
    const memberExamples = member.examples ?? [];
    for (let i = 0; i < memberExamples.length; i += 1) {
      examples.push({
        code: autoImportLib(exampleCode(memberExamples[i]), exp.name),
        label: `lib:${exp.name}.${member.name}#${i + 1}`,
        runnable: true,
      });
    }
    collectFencedFromProse(
      member.description,
      `lib:${exp.name}.${member.name}`,
      exp.name,
    );
    collectFencedFromProse(
      member.remarks,
      `lib:${exp.name}.${member.name}@remarks`,
      exp.name,
    );
  }
}

// 1b. Collect WC JSDoc HTML/TS examples across every surface.
for (const raw of model.wc.examples ?? []) {
  checkWcExampleHtml(exampleCode(raw), "wc:OEmbedElement", {
    mode: "general",
  });
}
collectFencedFromProse(model.wc.summary, "wc:OEmbedElement");
collectFencedFromProse(model.wc.remarks, "wc:OEmbedElement@remarks");
for (const attr of model.wc.attributes) {
  for (const raw of attr.examples ?? []) {
    checkWcExampleHtml(exampleCode(raw), `wc:attr:${attr.name}`, {
      mode: "general",
    });
  }
  collectFencedFromProse(attr.description, `wc:attr:${attr.name}`);
  collectFencedFromProse(attr.remarks, `wc:attr:${attr.name}@remarks`);
}
for (const prop of model.wc.properties ?? []) {
  for (const raw of prop.examples ?? []) {
    checkWcExampleHtml(exampleCode(raw), `wc:prop:${prop.name}`, {
      mode: "general",
    });
  }
  collectFencedFromProse(prop.description, `wc:prop:${prop.name}`);
  collectFencedFromProse(prop.remarks, `wc:prop:${prop.name}@remarks`);
}
for (const def of model.wc.staticDefaults ?? []) {
  for (const raw of def.examples ?? []) {
    checkWcExampleHtml(exampleCode(raw), `wc:default:${def.name}`, {
      mode: def.provider ? "provider" : "general",
      provider: def.provider,
    });
  }
}
for (const slot of model.wc.slots ?? []) {
  for (const raw of slot.examples ?? []) {
    checkWcExampleHtml(exampleCode(raw), `wc:slot:${slot.name}`, {
      mode: "general",
    });
  }
}
for (const css of model.wc.cssProps ?? []) {
  for (const raw of css.examples ?? []) {
    checkWcExampleHtml(exampleCode(raw), `wc:css:${css.name}`, {
      mode: "general",
    });
  }
}
for (const method of model.wc.methods) {
  const mode =
    method.name === "renderIframe"
      ? "fallback"
      : method.provider
        ? "provider"
        : "general";
  for (const raw of method.examples ?? []) {
    checkWcExampleHtml(exampleCode(raw), `wc:method:${method.name}`, {
      mode,
      provider: method.provider,
    });
  }
  collectFencedFromProse(method.description, `wc:method:${method.name}`);
  collectFencedFromProse(method.remarks, `wc:method:${method.name}@remarks`);
}
for (const t of model.wc.types ?? []) {
  collectFencedFromProse(t.summary, `wc:type:${t.name}`);
  collectFencedFromProse(t.remarks, `wc:type:${t.name}@remarks`);
  for (const member of t.members ?? []) {
    collectFencedFromProse(
      member.description,
      `wc:type:${t.name}.${member.name}`,
    );
    collectFencedFromProse(
      member.remarks,
      `wc:type:${t.name}.${member.name}@remarks`,
    );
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
  path.join(repoRoot, "packages/lib/README.md"),
  path.join(repoRoot, "packages/wc/README.md"),
  ...walkFiles(path.join(repoRoot, "packages/site/src/content/docs")),
];

interface DocTypecheckFile {
  code: string;
  fileName: string;
  label: string;
}

const docTypecheckFiles: DocTypecheckFile[] = [];
const allowedImportRe = /^(?:@social-embed\/|\.\.?\/|node:)/;

function hasUnsupportedImport(code: string): boolean {
  for (const m of code.matchAll(
    /\b(?:import|export)[\s\S]*?\bfrom\s+["']([^"']+)["']|\bimport\s+["']([^"']+)["']/g,
  )) {
    const spec = m[1] ?? m[2] ?? "";
    if (!allowedImportRe.test(spec)) return true;
  }
  return false;
}

for (const file of docFiles) {
  const content = readFileSync(file, "utf8");
  const rel = path.relative(repoRoot, file).replaceAll("\\", "/");
  for (const fence of content.matchAll(/```html[^\n]*\n([\s\S]*?)```/g)) {
    checkHtmlEmbedAttrs(fence[1] ?? "", rel);
  }
  if (file.endsWith("packages/wc/README.md") || file.endsWith("/README.md")) {
    // Only typecheck fenced doc blocks from packages/lib/README.md and site docs here;
    // root README.md runnable blocks are already collected in step 3 below.
    if (!file.endsWith("packages/lib/README.md")) continue;
  }
  const docKey = rel.replace(/[^a-zA-Z0-9_-]/g, "_");
  let idx = 0;
  for (const fence of content.matchAll(
    /^([ \t]*)```(tsx|typescript|ts)\b([^\n]*)\n([\s\S]*?)\n[ \t]*```/gm,
  )) {
    const indent = fence[1] ?? "";
    const lang = fence[2] ?? "ts";
    const meta = fence[3] ?? "";
    const rawCode = fence[4] ?? "";
    const code = rawCode
      .split("\n")
      .map((line) =>
        indent && line.startsWith(indent) ? line.slice(indent.length) : line,
      )
      .join("\n")
      .trim();
    if (!code || /\bno-check\b/.test(meta)) continue;
    if (!code.includes("@social-embed/")) continue;
    if (hasUnsupportedImport(code)) continue;
    idx += 1;
    const titleMatch = /\btitle=["']([^"']+\.(?:ts|tsx))["']/.exec(meta);
    const ext = lang === "tsx" ? ".tsx" : ".ts";
    const baseName = titleMatch ? titleMatch[1] : `block_${idx}${ext}`;
    docTypecheckFiles.push({
      code,
      fileName: path.join("docs", docKey, baseName),
      label: `${rel}#${baseName}`,
    });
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

  const wcDts = path
    .join(repoRoot, "packages/wc/dist/OEmbedElement.d.ts")
    .replaceAll("\\", "/");
  const wcReactDts = path
    .join(repoRoot, "packages/wc/react.d.ts")
    .replaceAll("\\", "/");
  for (const df of docTypecheckFiles) {
    const abs = path.join(tmpDir, df.fileName);
    const dir = path.dirname(abs);
    if (!readdirSync(tmpDir).includes("docs")) {
      writeFileSync(path.join(tmpDir, ".keep"), "");
    }
    execFileSync("mkdir", ["-p", dir]);
    const hasModule = /^\s*(?:import|export)\b/m.test(df.code);
    writeFileSync(abs, hasModule ? df.code : `${df.code}\nexport {};\n`);
  }

  writeFileSync(
    path.join(tmpDir, "tsconfig.json"),
    JSON.stringify(
      {
        compilerOptions: {
          jsx: "react-jsx",
          module: "ESNext",
          moduleResolution: "bundler",
          noEmit: true,
          paths: {
            "@social-embed/lib": [libEntry],
            "@social-embed/wc": [wcDts],
            "@social-embed/wc/react": [wcReactDts],
            react: [
              path
                .join(repoRoot, "node_modules/@types/react/index.d.ts")
                .replaceAll("\\", "/"),
            ],
            "react/jsx-runtime": [
              path
                .join(repoRoot, "node_modules/@types/react/jsx-runtime.d.ts")
                .replaceAll("\\", "/"),
            ],
          },
          skipLibCheck: true,
          strict: true,
          target: "ES2022",
          typeRoots: [
            path.join(repoRoot, "node_modules/@types").replaceAll("\\", "/"),
          ],
        },
        include: ["./example_*.ts", "./docs/**/*.ts", "./docs/**/*.tsx"],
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
  for (const check of wcSemanticChecks) {
    lines.push(`{
  const url = ${JSON.stringify(check.url)};
  const provider = lib.getProviderFromUrl(url);
  if (${JSON.stringify(check.mode)} === "provider") {
    assert.equal(provider?.name.toLowerCase(), ${JSON.stringify(check.provider)}, ${JSON.stringify(`${check.label}: URL did not match provider ${check.provider}`)});
    const embedUrl = lib.convertUrlToEmbedUrl(url);
    assert.ok(embedUrl.startsWith("https://"), ${JSON.stringify(`${check.label}: expected https embed URL`)});
    if (${JSON.stringify(check.url)}.includes("/shorts/")) {
      assert.equal(lib.isYouTubeShortsUrl(url), true, ${JSON.stringify(`${check.label}: expected YouTube Shorts URL`)});
    }
  } else if (${JSON.stringify(check.mode)} === "fallback") {
    assert.equal(lib.isValidUrl(url), true, ${JSON.stringify(`${check.label}: expected valid fallback URL`)});
    assert.equal(provider, undefined, ${JSON.stringify(`${check.label}: expected unrecognized URL for generic fallback`)});
  } else {
    assert.ok(Boolean(provider) || lib.isValidUrl(url), ${JSON.stringify(`${check.label}: expected valid media URL or recognized URI`)});
  }
}`);
  }
  lines.push(
    `console.log("EXEC_OK:" + results.length + ":WC_OK:" + ${wcSemanticChecks.length});`,
  );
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
    `doc-examples check: ok (${examples.length} TS examples typechecked & executed, ${docTypecheckFiles.length} doc TS/TSX blocks typechecked, ${wcSemanticChecks.length} WC <o-embed> examples verified semantically, ${docFiles.length} doc files checked for <o-embed> attrs)`,
  );
} finally {
  rmSync(tmpDir, { force: true, recursive: true });
}
