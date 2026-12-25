import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

interface ExampleSourceFile {
  label: string;
  lang: string;
  relPath: string;
}

export interface ExampleEntry {
  description: string;
  devCommand?: string;
  embedHeight?: number;
  license: string;
  name: string;
  notes?: string[];
  sidebarLabel: string;
  slug: string;
  sourceDirs: string[];
  sources: ExampleSourceFile[];
  summary: string;
  testCommand: string;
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

export const EXAMPLE_CATALOG: ExampleEntry[] = [
  {
    description:
      "Standalone Astro 7 app using @social-embed/lib and @social-embed/wc with SSR-safe builds, client hydration, and shared defaultRegistry.",
    devCommand: "pnpm run dev:example -- astro",
    embedHeight: 640,
    license: "MIT",
    name: "astro",
    sidebarLabel: "Astro 7",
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
    summary:
      "Builds cleanly under Astro 7 SSR without customElements globals, hydrates <o-embed> on the client, and shares one defaultRegistry singleton between @social-embed/lib and @social-embed/wc.",
    testCommand: "node scripts/test-consumers.mjs --only astro",
    title: "Astro 7",
  },
  {
    description:
      "Standalone TipTap 3 / ProseMirror editor integrating <o-embed> as an atomic block node with URL paste handling and HTML round-trip serialization.",
    devCommand: "pnpm run dev:example -- tiptap",
    embedHeight: 680,
    license: "MIT",
    name: "tiptap",
    sidebarLabel: "TipTap 3",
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
    summary:
      "Uses an atomic ProseMirror node, handlePaste with getProviderFromUrl(), and a NodeView whose ignoreMutation preserves selection mutations so the caret never traps.",
    testCommand: "node scripts/test-consumers.mjs --only tiptap",
    title: "TipTap 3 / ProseMirror",
  },
  {
    description:
      "Standalone Quill 2 editor registering a custom BlockEmbed blot for <o-embed> with bare-URL paste handling and clean getSemanticHTML() serialization.",
    devCommand: "pnpm run dev:example -- quill",
    embedHeight: 680,
    license: "BSD-3-Clause",
    name: "quill",
    sidebarLabel: "Quill 2",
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
    summary:
      "Extends Quill BlockEmbed with an explicit html() serializer and intercepts bare plain-text URL pastes before Quill skips clipboard matchers.",
    testCommand: "node scripts/test-consumers.mjs --only quill",
    title: "Quill 2",
  },
  {
    description:
      "Standalone vanilla Lexical editor implementing a block DecoratorNode for <o-embed> with PASTE_COMMAND handling and @lexical/html round-tripping.",
    devCommand: "pnpm run dev:example -- lexical",
    embedHeight: 680,
    license: "MIT",
    name: "lexical",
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
    summary:
      'Uses a vanilla DecoratorNode (isInline: false, decorate: null) with exportDOM/importDOM preserving <o-embed url="..."> instead of raw <iframe> markup.',
    testCommand: "node scripts/test-consumers.mjs --only lexical",
    title: "Lexical",
  },
  {
    description:
      "Vitest configurations for testing pure-ESM @social-embed/lib and <o-embed> in jsdom, happy-dom, and real Chromium via @vitest/browser-playwright.",
    license: "MIT",
    name: "vitest",
    notes: [
      "jsdom (examples/vitest-jsdom/): fast unit tests covering URL conversion, defaultRegistry sharing, and Shadow DOM output.",
      "happy-dom (examples/vitest-happy-dom/): lightweight DOM environment for CI unit suites.",
      "Browser mode (examples/vitest-browser/): real Chromium Shadow DOM rendering via @vitest/browser-playwright.",
      "Call defaultRegistry.unregister(name) in afterEach so custom providers never leak across tests.",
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
    summary:
      "Runs @social-embed/lib and @social-embed/wc directly as pure ESM with zero transform config in jsdom, happy-dom, and Playwright browser mode.",
    testCommand: [
      "node scripts/test-consumers.mjs --only vitest-jsdom",
      "node scripts/test-consumers.mjs --only vitest-happy-dom",
      "node scripts/test-consumers.mjs --only vitest-browser",
    ].join("\n"),
    title: "Vitest",
  },
  {
    description:
      "Jest 30 + jsdom configurations for loading pure-ESM @social-embed/lib and <o-embed> via native ESM, Node >=24.9 require(esm), or babel-jest.",
    license: "MIT",
    name: "jest",
    notes: [
      "Native ESM (examples/jest-esm/): runs Jest with NODE_OPTIONS=--experimental-vm-modules and transform: {}.",
      "CommonJS require(esm) (examples/jest-cjs-require-esm/): requires Node >=24.9 and NODE_OPTIONS=--experimental-vm-modules.",
      "Flag-free CommonJS (examples/jest-cjs-babel/): uses babel-jest with transformIgnorePatterns allowing @social-embed/* and lit packages.",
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
    summary:
      "Covers three CI-tested Jest 30 + jsdom setups for pure-ESM @social-embed/lib and @social-embed/wc packages (including lit@3).",
    testCommand: [
      "node scripts/test-consumers.mjs --only jest-esm",
      "node scripts/test-consumers.mjs --only jest-cjs-require-esm",
      "node scripts/test-consumers.mjs --only jest-cjs-babel",
    ].join("\n"),
    title: "Jest",
  },
  {
    description:
      "Playwright Chromium end-to-end testing patterns for <o-embed>, including standalone browser bundles and deterministic page.route() embed stubs.",
    license: "Apache-2.0",
    name: "playwright",
    notes: [
      "Standalone bundle (examples/browser-esm/): serves @social-embed/wc/dist/OEmbedElement.standalone.js directly with zero bundler or import map.",
      "Deterministic CI stubs (examples/astro/test-e2e.mjs): intercepts third-party embed hosts with page.route() so tests never flake on network latency or provider bot checks.",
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
    summary:
      "Verifies <o-embed> rendering, Shadow DOM attributes, custom providers, and editor paste/round-trip flows in real Chromium.",
    testCommand: [
      "node scripts/test-consumers.mjs --only browser-esm",
      "pnpm run test:integrations",
    ].join("\n"),
    title: "Playwright",
  },
];

export function readExampleSource(relPath: string): string {
  return readFileSync(path.join(examplesRoot, relPath), "utf8");
}
