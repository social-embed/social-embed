# Examples

Standalone consumer apps and test-runner fixtures kept outside
`pnpm-workspace.yaml` and verified in CI against freshly packed
`@social-embed/lib` and `@social-embed/wc` tarballs.

Each `package.json` uses `"0.0.0"` placeholders for `@social-embed/lib` and
`@social-embed/wc`; the runner scripts rewrite those to local tarballs. When
copying an example outside this repository, replace `"0.0.0"` with a published
version such as `"^0.3.0"`.

## Frameworks and editors

| Directory | License | What it demonstrates | Live docs |
| --- | --- | --- | --- |
| [astro/](astro/) | MIT | SSR-safe Astro static site, client hydration, and shared `defaultRegistry` | [Astro](https://social-embed.org/wc/examples/astro/) |
| [tiptap/](tiptap/) | MIT | Atomic ProseMirror node, `handlePaste`, click guard, drag reorder, HTML round-trip | [TipTap / ProseMirror](https://social-embed.org/wc/examples/tiptap/) |
| [quill/](quill/) | BSD-3-Clause | Custom `BlockEmbed` blot, bare-URL paste, click guard, drag reorder, `getSemanticHTML()` | [Quill](https://social-embed.org/wc/examples/quill/) |
| [lexical/](lexical/) | MIT | Vanilla block `DecoratorNode`, `PASTE_COMMAND`, click guard, drag reorder, `@lexical/html` round-trip | [Lexical](https://social-embed.org/wc/examples/lexical/) |

## Test runners, runtimes, and browser / TypeScript fixtures

| Directory | Tooling | What it verifies |
| --- | --- | --- |
| [browser-esm/](browser-esm/) | Playwright Chromium | `dist/OEmbedElement.standalone.js` without bundler or import map, late registration with `defaultDimensions`, built-in override, and `unregister()` fallback |
| [node-and-bun/](node-and-bun/) | Node.js, Bun | ESM imports, Node `require(esm)` for `@social-embed/lib`, and SSR import of `@social-embed/wc` without `customElements` |
| [typescript-matrix/](typescript-matrix/) | TypeScript (`tsc`) | `Node16`, `NodeNext`, and `bundler` module resolution (`skipLibCheck` on and off) plus React 19 JSX typing via `@social-embed/wc/react` |
| [vitest-jsdom/](vitest-jsdom/) | Vitest, `jsdom` | Shared `defaultRegistry`, late registration with `defaultDimensions`, built-in `YouTube` override, and `unregister()` fallback |
| [vitest-happy-dom/](vitest-happy-dom/) | Vitest, `happy-dom` | URL conversion and `<o-embed>` rendering in `happy-dom` |
| [vitest-browser/](vitest-browser/) | Vitest Browser Mode, Playwright | Real Chromium Shadow DOM Spotify dimensions and shared custom provider |
| [jest-esm/](jest-esm/) | Jest, `jsdom` | Native ESM with `NODE_OPTIONS=--experimental-vm-modules` and `transform: {}` |
| [jest-cjs-babel/](jest-cjs-babel/) | Jest, `jsdom`, `babel-jest` | Flag-free CommonJS via `babel.config.cjs` and `transformIgnorePatterns` |
| [jest-cjs-require-esm/](jest-cjs-require-esm/) | Jest, `jsdom` | CommonJS `require(esm)` on Node `>=24.9` with `NODE_OPTIONS=--experimental-vm-modules` |

## Run from repository root

Run the core consumer test-runner matrix:

```console
$ pnpm run test:consumers
```

Run the four framework and editor E2E suites:

```console
$ pnpm run test:integrations
```

Run a single fixture by directory name (for example `tiptap`):

```console
$ node scripts/test-consumers.mjs --only tiptap
```

Start a standalone dev server for an integration example (for example `astro`):

```console
$ pnpm run dev:example -- astro
```
