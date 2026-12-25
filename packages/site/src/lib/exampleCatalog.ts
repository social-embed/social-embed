import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { REPO_URL } from "./seo";

interface ExampleSourceFile {
  label: string;
  lang: string;
  relPath: string;
}

export type InlineSegment =
  | string
  | { code: string; href?: string }
  | { href: string; label: string };

export interface ExampleEntry {
  description: string;
  devCommand?: string;
  docsLinks: Array<{ href: string; label: string }>;
  embedHeight?: number;
  license: string;
  name: string;
  notes?: InlineSegment[][];
  sidebarLabel: string;
  slug: string;
  sourceDirs: string[];
  sources: ExampleSourceFile[];
  summary: InlineSegment[];
  testCommands: string[];
  title: string;
}

/**
 * Locate `<repoRoot>/examples` reliably during both `astro dev` and `astro build`
 * (Astro 7 bundles prerender chunks into `dist/.prerender/chunks/`, shifting
 * `import.meta.dirname` relative to `src/lib/`).
 */
function findExamplesRoot(): string {
  for (const start of [process.cwd(), import.meta.dirname]) {
    let dir = path.resolve(start);
    while (true) {
      const candidate = path.join(dir, "examples");
      if (existsSync(path.join(candidate, "astro", "package.json"))) {
        return candidate;
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
  throw new Error("Could not locate repository examples/ directory");
}

const examplesRoot = findExamplesRoot();

export function githubSourceUrl(repoPath: string): string {
  const isDirectory = repoPath.endsWith("/");
  const normalized = repoPath.replace(/^\/+/, "").replace(/\/+$/, "");
  const kind = isDirectory ? "tree" : "blob";
  return `${REPO_URL}/${kind}/master/${normalized}`;
}

export const EXAMPLE_CATALOG: ExampleEntry[] = [
  {
    description:
      "Standalone Astro app using @social-embed/lib and @social-embed/wc with SSR-safe builds, client hydration, and shared defaultRegistry.",
    devCommand: "pnpm run dev:example -- astro",
    docsLinks: [{ href: "https://docs.astro.build/", label: "Astro docs" }],
    embedHeight: 640,
    license: "MIT",
    name: "astro",
    sidebarLabel: "Astro",
    slug: "astro",
    sourceDirs: ["examples/astro/"],
    sources: [
      {
        label: "src/pages/index.astro",
        lang: "astro",
        relPath: "astro/src/pages/index.astro",
      },
      {
        label: "astro.config.mjs",
        lang: "js",
        relPath: "astro/astro.config.mjs",
      },
      {
        label: "package.json",
        lang: "json",
        relPath: "astro/package.json",
      },
    ],
    summary: [
      "Builds cleanly under ",
      { href: "https://docs.astro.build/", label: "Astro" },
      " SSR without ",
      { code: "customElements" },
      " globals, hydrates ",
      { code: "<o-embed>" },
      " on the client, and shares one ",
      {
        code: "defaultRegistry",
        href: "/lib/api-reference/registry/defaultRegistry/",
      },
      " singleton between ",
      { code: "@social-embed/lib", href: "/lib/" },
      " and ",
      { code: "@social-embed/wc", href: "/wc/" },
      ".",
    ],
    testCommands: ["node scripts/test-consumers.mjs --only astro"],
    title: "Astro",
  },
  {
    description:
      "Standalone TipTap / ProseMirror editor integrating <o-embed> as an atomic block node with URL paste handling, opt-in click guard, drag-and-drop reordering, and HTML round-trip serialization.",
    devCommand: "pnpm run dev:example -- tiptap",
    docsLinks: [
      {
        href: "https://tiptap.dev/docs/editor/getting-started/overview",
        label: "TipTap docs",
      },
      {
        href: "https://prosemirror.net/docs/ref/",
        label: "ProseMirror ref",
      },
    ],
    embedHeight: 680,
    license: "MIT",
    name: "tiptap",
    notes: [
      [
        "Uses ",
        {
          code: 'activation="click"',
          href: "/wc/api-reference/attributes/activation/",
        },
        " on the editor DOM node so the first click selects/drags and the second click (or ",
        { code: "Enter" },
        "/",
        { code: "Space" },
        ") unlocks the player, while ",
        { code: "renderHTML()" },
        " keeps serialized HTML clean as ",
        { code: '<o-embed url="...">' },
        ".",
      ],
      [
        "Pairs block-midpoint ",
        { code: "handleDrop" },
        " reordering with ",
        { code: "↑" },
        "/",
        { code: "↓" },
        " buttons and ",
        { code: "Alt+ArrowUp" },
        "/",
        { code: "Alt+ArrowDown" },
        " shortcuts.",
      ],
      [
        "Uses an external Lock embed button with ",
        { code: "aria-disabled" },
        " (not ",
        { code: "disabled" },
        ") to handle the cross-origin iframe ",
        { code: "Escape" },
        " caveat; see ",
        {
          href: "/integration-patterns/#selecting-dragging-and-interacting",
          label: "Selecting, dragging, and interacting",
        },
        ".",
      ],
    ],
    sidebarLabel: "TipTap",
    slug: "tiptap",
    sourceDirs: ["examples/tiptap/"],
    sources: [
      {
        label: "src/oembed-node.ts",
        lang: "ts",
        relPath: "tiptap/src/oembed-node.ts",
      },
      {
        label: "src/main.ts",
        lang: "ts",
        relPath: "tiptap/src/main.ts",
      },
      {
        label: "package.json",
        lang: "json",
        relPath: "tiptap/package.json",
      },
    ],
    summary: [
      "Uses an ",
      {
        href: "https://tiptap.dev/docs/editor/extensions/custom-extensions/create-new/node",
        label: "atomic ProseMirror node",
      },
      ", ",
      {
        code: "handlePaste",
        href: "https://prosemirror.net/docs/ref/#view.EditorProps.handlePaste",
      },
      " with ",
      {
        code: "getProviderFromUrl()",
        href: "/lib/api-reference/universal/getProviderFromUrl/",
      },
      ", and a ",
      {
        code: "NodeView",
        href: "https://prosemirror.net/docs/ref/#view.NodeView",
      },
      " whose ",
      { code: "ignoreMutation" },
      " preserves ",
      { code: "selection" },
      " mutations so the caret never traps around ",
      { code: "<o-embed>" },
      ".",
    ],
    testCommands: ["node scripts/test-consumers.mjs --only tiptap"],
    title: "TipTap / ProseMirror",
  },
  {
    description:
      "Standalone Quill editor registering a custom BlockEmbed blot for <o-embed> with bare-URL paste handling, opt-in click guard, drag-and-drop reordering, and clean getSemanticHTML() serialization.",
    devCommand: "pnpm run dev:example -- quill",
    docsLinks: [
      { href: "https://quilljs.com/docs/api/", label: "Quill docs" },
      {
        href: "https://quilljs.com/docs/guides/cloning-medium-with-parchment/",
        label: "Parchment guide",
      },
    ],
    embedHeight: 680,
    license: "BSD-3-Clause",
    name: "quill",
    notes: [
      [
        "Applies ",
        {
          code: 'activation="click"',
          href: "/wc/api-reference/attributes/activation/",
        },
        " in ",
        { code: "OEmbedBlot.create()" },
        " while ",
        { code: "html()" },
        " emits clean ",
        { code: '<o-embed url="..."></o-embed>' },
        ".",
      ],
      [
        "Quill's ",
        { code: "Scroll.handleDragStart" },
        " calls ",
        { code: "preventDefault()" },
        " unconditionally; a capture-phase ",
        { code: "dragstart" },
        " ",
        { code: "stopPropagation()" },
        " lets locked embeds drag and reorder via a single undoable Delta.",
      ],
      [
        "Adds ",
        { code: "ArrowLeft" },
        "/",
        { code: "ArrowRight" },
        " block navigation, ",
        { code: "↑" },
        "/",
        { code: "↓" },
        " buttons (",
        { code: "Alt+Arrow" },
        "), and an ",
        { code: "aria-disabled" },
        " Lock embed button; see ",
        {
          href: "/integration-patterns/#selecting-dragging-and-interacting",
          label: "Selecting, dragging, and interacting",
        },
        ".",
      ],
    ],
    sidebarLabel: "Quill",
    slug: "quill",
    sourceDirs: ["examples/quill/"],
    sources: [
      {
        label: "src/oembed-blot.ts",
        lang: "ts",
        relPath: "quill/src/oembed-blot.ts",
      },
      {
        label: "src/main.ts",
        lang: "ts",
        relPath: "quill/src/main.ts",
      },
      {
        label: "package.json",
        lang: "json",
        relPath: "quill/package.json",
      },
    ],
    summary: [
      "Extends Quill ",
      {
        code: "BlockEmbed",
        href: "https://quilljs.com/docs/guides/cloning-medium-with-parchment/",
      },
      " with ",
      { code: 'contenteditable="false"' },
      " and an explicit ",
      { code: "html()" },
      " serializer for clean ",
      { code: "getSemanticHTML()" },
      " output, and intercepts bare plain-text URL pastes before ",
      {
        href: "https://quilljs.com/docs/modules/clipboard/",
        label: "Clipboard",
      },
      " skips matchers for ",
      { code: "<o-embed>" },
      ".",
    ],
    testCommands: ["node scripts/test-consumers.mjs --only quill"],
    title: "Quill",
  },
  {
    description:
      "Standalone vanilla Lexical editor implementing a block DecoratorNode for <o-embed> with PASTE_COMMAND handling, opt-in click guard, drag-and-drop reordering, and @lexical/html round-tripping.",
    devCommand: "pnpm run dev:example -- lexical",
    docsLinks: [
      { href: "https://lexical.dev/docs/intro", label: "Lexical docs" },
      {
        href: "https://lexical.dev/docs/packages/lexical-html",
        label: "@lexical/html",
      },
    ],
    embedHeight: 680,
    license: "MIT",
    name: "lexical",
    notes: [
      [
        "Applies ",
        {
          code: 'activation="click"',
          href: "/wc/api-reference/attributes/activation/",
        },
        " in ",
        { code: "OEmbedNode.createDOM()" },
        " while ",
        { code: "exportDOM()" },
        " emits clean ",
        { code: '<o-embed url="...">' },
        ".",
      ],
      [
        "Lexical's ",
        { code: "DRAGSTART_COMMAND" },
        " covers ",
        { code: "RangeSelection" },
        " only; native capture-phase drag handlers pass ",
        { code: "{ editor }" },
        " to ",
        { code: "getEditorState().read()" },
        " and reorder via ",
        { code: "insertBefore" },
        "/",
        { code: "insertAfter" },
        ".",
      ],
      [
        "Stops ",
        { code: "click" },
        " propagation in capture phase on both Click 1 and Click 2 so Lexical does not clear ",
        { code: "NodeSelection" },
        " on mobile tap; see ",
        {
          href: "/integration-patterns/#selecting-dragging-and-interacting",
          label: "Selecting, dragging, and interacting",
        },
        ".",
      ],
    ],
    sidebarLabel: "Lexical",
    slug: "lexical",
    sourceDirs: ["examples/lexical/"],
    sources: [
      {
        label: "src/oembed-node.ts",
        lang: "ts",
        relPath: "lexical/src/oembed-node.ts",
      },
      {
        label: "src/main.ts",
        lang: "ts",
        relPath: "lexical/src/main.ts",
      },
      {
        label: "package.json",
        lang: "json",
        relPath: "lexical/package.json",
      },
    ],
    summary: [
      "Uses a vanilla ",
      {
        code: "DecoratorNode",
        href: "https://lexical.dev/docs/concepts/nodes",
      },
      " (",
      { code: "isInline: false" },
      ", ",
      { code: "decorate: null" },
      ") with ",
      { code: "exportDOM" },
      "/",
      { code: "importDOM" },
      " via ",
      {
        code: "@lexical/html",
        href: "https://lexical.dev/docs/packages/lexical-html",
      },
      " and ",
      { code: "PASTE_COMMAND" },
      ", preserving ",
      { code: '<o-embed url="...">' },
      " instead of raw ",
      { code: "<iframe>" },
      " markup.",
    ],
    testCommands: ["node scripts/test-consumers.mjs --only lexical"],
    title: "Lexical",
  },
  {
    description:
      "Vitest configurations for testing pure-ESM @social-embed/lib and <o-embed> in jsdom, happy-dom, and real Chromium via @vitest/browser-playwright.",
    docsLinks: [
      { href: "https://vitest.dev/guide/", label: "Vitest docs" },
      {
        href: "https://vitest.dev/guide/browser/",
        label: "Vitest Browser Mode",
      },
    ],
    license: "MIT",
    name: "vitest",
    notes: [
      [
        { code: "jsdom", href: "https://github.com/jsdom/jsdom" },
        " (",
        {
          code: "examples/vitest-jsdom/",
          href: githubSourceUrl("examples/vitest-jsdom/"),
        },
        "): fast unit tests using ",
        {
          code: 'environment: "jsdom"',
          href: "https://vitest.dev/config/environment",
        },
        " covering URL conversion, ",
        {
          code: "defaultRegistry",
          href: "/lib/api-reference/registry/defaultRegistry/",
        },
        " sharing, and Shadow DOM output.",
      ],
      [
        { code: "happy-dom", href: "https://github.com/capricorn86/happy-dom" },
        " (",
        {
          code: "examples/vitest-happy-dom/",
          href: githubSourceUrl("examples/vitest-happy-dom/"),
        },
        "): lightweight DOM environment using ",
        {
          code: 'environment: "happy-dom"',
          href: "https://vitest.dev/config/environment",
        },
        " for CI unit suites.",
      ],
      [
        "Browser mode (",
        {
          code: "examples/vitest-browser/",
          href: githubSourceUrl("examples/vitest-browser/"),
        },
        "): real Chromium Shadow DOM rendering via ",
        {
          code: "@vitest/browser-playwright",
          href: "https://vitest.dev/guide/browser/",
        },
        ".",
      ],
      [
        "Call ",
        {
          code: "defaultRegistry.unregister(name)",
          href: "/lib/api-reference/registry/EmbedProviderRegistry/unregister/",
        },
        " in ",
        { code: "afterEach" },
        " so custom providers never leak across tests.",
      ],
    ],
    sidebarLabel: "Vitest",
    slug: "vitest",
    sourceDirs: [
      "examples/vitest-jsdom/",
      "examples/vitest-happy-dom/",
      "examples/vitest-browser/",
    ],
    sources: [
      {
        label: "vitest-jsdom/vitest.config.ts",
        lang: "ts",
        relPath: "vitest-jsdom/vitest.config.ts",
      },
      {
        label: "vitest-jsdom/embed.test.ts",
        lang: "ts",
        relPath: "vitest-jsdom/embed.test.ts",
      },
      {
        label: "vitest-happy-dom/vitest.config.ts",
        lang: "ts",
        relPath: "vitest-happy-dom/vitest.config.ts",
      },
      {
        label: "vitest-browser/vitest.config.ts",
        lang: "ts",
        relPath: "vitest-browser/vitest.config.ts",
      },
      {
        label: "vitest-jsdom/package.json",
        lang: "json",
        relPath: "vitest-jsdom/package.json",
      },
    ],
    summary: [
      "Runs ",
      { code: "@social-embed/lib", href: "/lib/" },
      " and ",
      { code: "@social-embed/wc", href: "/wc/" },
      " directly as pure ESM with zero transform config in ",
      { code: "jsdom", href: "https://github.com/jsdom/jsdom" },
      ", ",
      { code: "happy-dom", href: "https://github.com/capricorn86/happy-dom" },
      ", and ",
      {
        code: "@vitest/browser-playwright",
        href: "https://vitest.dev/guide/browser/",
      },
      ".",
    ],
    testCommands: [
      "node scripts/test-consumers.mjs --only vitest-jsdom",
      "node scripts/test-consumers.mjs --only vitest-happy-dom",
      "node scripts/test-consumers.mjs --only vitest-browser",
    ],
    title: "Vitest",
  },
  {
    description:
      "Jest + jsdom configurations for loading pure-ESM @social-embed/lib and <o-embed> via native ESM, Node >=24.9 require(esm), or babel-jest.",
    docsLinks: [
      {
        href: "https://jestjs.io/docs/ecmascript-modules",
        label: "Jest ESM docs",
      },
      {
        href: "https://jestjs.io/docs/configuration",
        label: "Jest config",
      },
      {
        href: "https://babeljs.io/docs/config-files#project-wide-configuration",
        label: "Babel config",
      },
    ],
    license: "MIT",
    name: "jest",
    notes: [
      [
        "Native ESM (",
        {
          code: "examples/jest-esm/",
          href: githubSourceUrl("examples/jest-esm/"),
        },
        "): runs Jest with ",
        {
          code: "NODE_OPTIONS=--experimental-vm-modules",
          href: "https://jestjs.io/docs/ecmascript-modules",
        },
        " and ",
        { code: "transform: {}" },
        ".",
      ],
      [
        "CommonJS ",
        {
          code: "require(esm)",
          href: "https://nodejs.org/api/modules.html#loading-ecmascript-modules-using-require",
        },
        " (",
        {
          code: "examples/jest-cjs-require-esm/",
          href: githubSourceUrl("examples/jest-cjs-require-esm/"),
        },
        "): requires Node ",
        { code: ">=24.9" },
        " and ",
        {
          code: "NODE_OPTIONS=--experimental-vm-modules",
          href: "https://jestjs.io/docs/ecmascript-modules",
        },
        ".",
      ],
      [
        "Flag-free CommonJS (",
        {
          code: "examples/jest-cjs-babel/",
          href: githubSourceUrl("examples/jest-cjs-babel/"),
        },
        "): uses ",
        {
          code: "babel-jest",
          href: "https://jestjs.io/docs/getting-started#using-babel",
        },
        " with project-wide ",
        {
          code: "babel.config.cjs",
          href: "https://babeljs.io/docs/config-files#project-wide-configuration",
        },
        " and ",
        {
          code: "transformIgnorePatterns",
          href: "https://jestjs.io/docs/configuration#transformignorepatterns-arraystring",
        },
        " allowing ",
        { code: "@social-embed/*" },
        " and ",
        { code: "lit", href: "https://lit.dev/docs/" },
        " packages.",
      ],
    ],
    sidebarLabel: "Jest",
    slug: "jest",
    sourceDirs: [
      "examples/jest-esm/",
      "examples/jest-cjs-require-esm/",
      "examples/jest-cjs-babel/",
    ],
    sources: [
      {
        label: "jest-esm/jest.config.mjs",
        lang: "js",
        relPath: "jest-esm/jest.config.mjs",
      },
      {
        label: "jest-esm/embed.test.js",
        lang: "js",
        relPath: "jest-esm/embed.test.js",
      },
      {
        label: "jest-cjs-require-esm/embed.test.js",
        lang: "js",
        relPath: "jest-cjs-require-esm/embed.test.js",
      },
      {
        label: "jest-cjs-babel/jest.config.cjs",
        lang: "js",
        relPath: "jest-cjs-babel/jest.config.cjs",
      },
      {
        label: "jest-cjs-babel/babel.config.cjs",
        lang: "js",
        relPath: "jest-cjs-babel/babel.config.cjs",
      },
      {
        label: "jest-esm/package.json",
        lang: "json",
        relPath: "jest-esm/package.json",
      },
    ],
    summary: [
      "Covers three CI-tested ",
      { href: "https://jestjs.io/docs/ecmascript-modules", label: "Jest" },
      " + ",
      { code: "jsdom", href: "https://github.com/jsdom/jsdom" },
      " setups for pure-ESM ",
      { code: "@social-embed/lib", href: "/lib/" },
      " and ",
      { code: "@social-embed/wc", href: "/wc/" },
      " packages (including ",
      { code: "lit@3", href: "https://lit.dev/docs/" },
      ").",
    ],
    testCommands: [
      "node scripts/test-consumers.mjs --only jest-esm",
      "node scripts/test-consumers.mjs --only jest-cjs-require-esm",
      "node scripts/test-consumers.mjs --only jest-cjs-babel",
    ],
    title: "Jest",
  },
  {
    description:
      "Playwright Chromium end-to-end testing patterns for <o-embed>, including standalone browser bundles and deterministic page.route() embed stubs.",
    docsLinks: [
      { href: "https://playwright.dev/docs/intro", label: "Playwright docs" },
      {
        href: "https://playwright.dev/docs/network#handle-requests",
        label: "Network routing",
      },
    ],
    license: "Apache-2.0",
    name: "playwright",
    notes: [
      [
        "Standalone bundle (",
        {
          code: "examples/browser-esm/",
          href: githubSourceUrl("examples/browser-esm/"),
        },
        "): serves ",
        { code: "@social-embed/wc/dist/OEmbedElement.standalone.js" },
        " directly with zero bundler or import map.",
      ],
      [
        "Deterministic CI stubs (",
        {
          code: "examples/astro/test-e2e.mjs",
          href: githubSourceUrl("examples/astro/test-e2e.mjs"),
        },
        "): intercepts third-party embed hosts with ",
        {
          code: "page.route()",
          href: "https://playwright.dev/docs/network#handle-requests",
        },
        " so tests never flake on network latency or provider bot checks.",
      ],
    ],
    sidebarLabel: "Playwright",
    slug: "playwright",
    sourceDirs: ["examples/browser-esm/", "examples/astro/test-e2e.mjs"],
    sources: [
      {
        label: "browser-esm/test-browser.mjs",
        lang: "js",
        relPath: "browser-esm/test-browser.mjs",
      },
      {
        label: "browser-esm/package.json",
        lang: "json",
        relPath: "browser-esm/package.json",
      },
      {
        label: "astro/test-e2e.mjs",
        lang: "js",
        relPath: "astro/test-e2e.mjs",
      },
    ],
    summary: [
      "Uses ",
      { href: "https://playwright.dev/docs/intro", label: "Playwright" },
      " to verify ",
      { code: "<o-embed>" },
      " rendering, Shadow DOM attributes, custom providers, and editor paste/round-trip flows in real Chromium.",
    ],
    testCommands: [
      "node scripts/test-consumers.mjs --only browser-esm",
      "pnpm run test:integrations",
    ],
    title: "Playwright",
  },
];

const wcPackageVersion = (
  JSON.parse(
    readFileSync(
      path.join(examplesRoot, "..", "packages", "wc", "package.json"),
      "utf8",
    ),
  ) as { version: string }
).version;

export function readExampleSource(relPath: string): string {
  const raw = readFileSync(path.join(examplesRoot, relPath), "utf8");
  if (!relPath.endsWith("package.json")) return raw;
  return raw.replace(
    /("@social-embed\/(?:lib|wc)"\s*:\s*)"0\.0\.0"/g,
    `$1"^${wcPackageVersion}"`,
  );
}
