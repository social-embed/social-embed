import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

interface ExampleSourceFile {
  label: string;
  lang: string;
  relPath: string;
}

export interface ExampleEntry {
  description: string;
  embedHeight: number;
  license: string;
  name: string;
  slug: string;
  sources: ExampleSourceFile[];
  summary: string;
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
    embedHeight: 640,
    license: "MIT",
    name: "astro",
    slug: "astro",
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
    title: "Astro 7",
  },
  {
    description:
      "Standalone TipTap 3 / ProseMirror editor integrating <o-embed> as an atomic block node with URL paste handling and HTML round-trip serialization.",
    embedHeight: 680,
    license: "MIT",
    name: "tiptap",
    slug: "tiptap",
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
    title: "TipTap 3 / ProseMirror",
  },
  {
    description:
      "Standalone Quill 2 editor registering a custom BlockEmbed blot for <o-embed> with bare-URL paste handling and clean getSemanticHTML() serialization.",
    embedHeight: 680,
    license: "BSD-3-Clause",
    name: "quill",
    slug: "quill",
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
    title: "Quill 2",
  },
  {
    description:
      "Standalone vanilla Lexical editor implementing a block DecoratorNode for <o-embed> with PASTE_COMMAND handling and @lexical/html round-tripping.",
    embedHeight: 680,
    license: "MIT",
    name: "lexical",
    slug: "lexical",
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
    title: "Lexical",
  },
];

export function readExampleSource(relPath: string): string {
  return readFileSync(path.join(examplesRoot, relPath), "utf8");
}
