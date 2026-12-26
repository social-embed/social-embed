---
title: Migration notes
slug: migration
description: Breaking changes and upgrade guides for @social-embed/lib and @social-embed/wc.
sidebar:
  order: 45
---

## Upcoming release (pure ESM)

`@social-embed/lib` and `@social-embed/wc` now ship pure ESM (`"type": "module"`, `exports["."] = { types, default }`), drop `.umd.cjs` builds and `exports["."].require`, externalize `lit` and `@social-embed/lib` in `@social-embed/wc`'s default npm entry, and move React 19 JSX typing to an opt-in subpath (`@social-embed/wc/react`). `engines.node` remains `>=22`.

### Shadow DOM styling, proportional sizing, and opt-in editor guard

These additions are backward-compatible and require no changes for standard `<o-embed url="...">` embeds:

- **Iframe CSS part**: every rendered iframe exposes `part="iframe"` for styling with `o-embed::part(iframe)`.
- **Proportional fixed-pixel scaling**: when both resolved dimensions are fixed pixel lengths, `<o-embed>` emits `height: auto` and `aspect-ratio: <width> / <height>` so embeds shrink proportionally inside narrow containers. Percentage-width providers such as Spotify keep their fixed pixel height (`100%` × `352px`).
- **Opt-in interaction guard**: default embeds remain immediately interactive with no outline. Rich-text editors and draggable canvases can opt into [`activation="click"`](/wc/api-reference/attributes/activation/) to lock iframe pointer events via `:state(locked)`/`:state(interactive)`, control state with `activate()`, `lock()`, and `isInteractive`, and listen for `o-embed-activate` / `o-embed-lock`. See [Selecting, dragging, and interacting](/integration-patterns/#selecting-dragging-and-interacting).

### Pure ESM and Jest + `jsdom`

`require("@social-embed/lib")` works natively on Node.js `>=22.12` via [`require(esm)`](https://nodejs.org/api/modules.html#loading-ecmascript-modules-using-require). In [Jest](https://jestjs.io/docs/ecmascript-modules) + [`jsdom`](https://github.com/jsdom/jsdom), flag-free CommonJS suites hit `ERR_REQUIRE_ESM` on pure-ESM packages (including [`lit@3`](https://lit.dev/docs/)). Choose one of four tested setups (matching [`examples/`](https://github.com/social-embed/social-embed/tree/master/examples) in the repository; see [Jest](/wc/examples/jest/) and [Vitest](/wc/examples/vitest/) integrations):

1. **[Jest native ESM](https://jestjs.io/docs/ecmascript-modules)** ([`NODE_OPTIONS=--experimental-vm-modules`](https://jestjs.io/docs/ecmascript-modules), `"type": "module"`):

   ```js
   // jest.config.mjs
   export default {
     testEnvironment: "jsdom",
     transform: {},
   };
   ```

2. **Jest `>=30.5` CJS [`require(esm)`](https://nodejs.org/api/modules.html#loading-ecmascript-modules-using-require)** (Node `>=24.9`, [`NODE_OPTIONS=--experimental-vm-modules`](https://jestjs.io/docs/ecmascript-modules)):

   ```js
   // jest.config.cjs
   module.exports = {
     testEnvironment: "jsdom",
     transform: {},
   };
   ```

3. **Jest CJS with [`babel-jest`](https://jestjs.io/docs/getting-started#using-babel)** (no Node flags, works on Node 22/24/26). Install `@babel/core`, `@babel/preset-env`, and `babel-jest` as dev dependencies, use a project-wide [`babel.config.cjs`](https://babeljs.io/docs/config-files#project-wide-configuration) (not `.babelrc`, which Babel ignores inside `node_modules`), and configure [`transformIgnorePatterns`](https://jestjs.io/docs/configuration#transformignorepatterns-arraystring) to allowlist `@social-embed` plus [`lit`](https://lit.dev/docs/)'s transitive ESM packages (pattern covers both flat npm/yarn and pnpm `.pnpm/` layouts):

   ```js
   // babel.config.cjs
   module.exports = {
     presets: [["@babel/preset-env", { targets: { node: "current" } }]],
   };
   ```

   ```js
   // jest.config.cjs
   module.exports = {
     testEnvironment: "jsdom",
     transformIgnorePatterns: [
       "/node_modules/(?!(\\.pnpm/(@social-embed\\+|lit@|@lit\\+|lit-html@|lit-element@|@lit-labs\\+)|(@social-embed|lit|@lit|lit-html|lit-element|@lit-labs)/))",
     ],
   };
   ```

4. **[Vitest](https://vitest.dev/guide/)** (native ESM with no Node flags): use [`environment: "jsdom"`](https://vitest.dev/config/environment) for silent iframe handling, [`environment: "happy-dom"`](https://github.com/capricorn86/happy-dom) (note: `happy-dom` disables iframe page loading by default and logs `NotSupportedError` to its page console when an `<iframe>` connects), or [`@vitest/browser-playwright`](https://vitest.dev/guide/browser/) Chromium browser mode.

### Classic `<script src>` and raw CDN URLs

Replace classic non-module `<script src=".../OEmbedElement.umd.cjs">` and `<script src=".../lib.umd.cjs">` tags with `<script type="module">`:

- **npm-rewriting CDNs** (resolve externalized `lit` and `@social-embed/lib` automatically):
  - `https://esm.sh/@social-embed/wc` / `https://esm.sh/@social-embed/lib`
  - `https://cdn.jsdelivr.net/npm/@social-embed/wc/+esm` / `https://cdn.jsdelivr.net/npm/@social-embed/lib/+esm`
- **Raw un-rewritten CDN URLs** (self-contained bundle with `lit` and `@social-embed/lib` inlined, no import map needed):
  - `https://unpkg.com/@social-embed/wc/dist/OEmbedElement.standalone.js`
  - `https://cdn.jsdelivr.net/npm/@social-embed/wc/dist/OEmbedElement.standalone.js`
  - `https://unpkg.com/@social-embed/lib/dist/lib.js`

### React 19 JSX typing

The ambient global `declare global { namespace JSX { ... } }` augmentation is removed from `@social-embed/wc` to avoid polluting non-React JSX projects. React 19 TypeScript consumers opt in with one line in a declaration file (such as `src/global.d.ts`):

```ts
import type {} from "@social-embed/wc/react";
```

`HTMLElementTagNameMap` remains registered automatically when you import `@social-embed/wc`.

### SSR and partial DOM imports

`@social-embed/wc` now guards top-level registration with `typeof customElements !== "undefined"`, so importing it in SSR or partial DOM runtimes without `customElements` no longer throws `ReferenceError`. Keep dynamic client-side imports so `<o-embed>` registers in the browser.

## 0.1.0-next.14 (2026-12-17)

- **For library consumers**:
  - `VimeoProvider.getIdFromUrl()` returns `[id, hash]` for an unlisted Vimeo URL. For any other Vimeo URL it still returns the ID string. If you pass its result to `getEmbedUrlFromId()`, pass the hash as the second argument, or call `convertUrlToEmbedUrl(url)`, which does both steps:

    ```ts
    import { VimeoProvider } from "@social-embed/lib";

    const result = VimeoProvider.getIdFromUrl("https://vimeo.com/123456789/0a1b2c3d4e");
    // ["123456789", "0a1b2c3d4e"]

    const [id, hash] = Array.isArray(result) ? result : [result];
    VimeoProvider.getEmbedUrlFromId(id, hash);
    // "https://player.vimeo.com/video/123456789?h=0a1b2c3d4e"
    ```

  - `getVimeoIdFromUrl()` still returns the ID string. Read the hash with `getVimeoHashFromUrl()`.
- **For `<o-embed>` usage** in [`@social-embed/wc`](/wc/):
  - No code changes required. `<o-embed>` keeps the hash of an unlisted Vimeo URL.
- **For both packages**:
  - `engines.node` is `>=22`, up from `>=18`.

## `Provider` enum removal (2025-01-05)

Shipped in [`@social-embed/lib`](/lib/) `0.1.0-next.10` and [`@social-embed/wc`](/wc/) `0.1.0-next.12`.

- **For library consumers**:
  - Remove references to `Provider.*`; rely on `getProviderFromUrl(url)?.name` or use `convertUrlToEmbedUrl(url)` for an auto-detected embed link.
- **For `<o-embed>` usage** in [`@social-embed/wc`](/wc/):
  - No user code changes typically required, unless you were depending on the `Provider` enum externally.
  - Now it’s enough to set [`url`](/wc/api-reference/attributes/url/) on `<o-embed>`. Unknown providers use the [generic fallback](/wc/providers/generic/) `<iframe>` or produce an error message for invalid URLs.

---

For detailed changelogs, see the [Library release notes](/lib/release-notes/) and [Web Component release notes](/wc/release-notes/).
