---
title: Release notes
description: Latest updates for the @social-embed web component.
sidebar:
  order: 90
---

## Upcoming release

<!-- _Enter the most recent changes here_ -->

## 0.3.1 (2026-12-26)

Adds reactive custom-provider updates, built-in provider overrides, provider default dimensions, and fixes JS-property sizing and CSS unit handling.

### Enhancements

- **Reactive custom providers**: Mounted `<o-embed>` elements now subscribe to `defaultRegistry` and automatically re-render when providers are registered or unregistered after initial load; guarded (`activation="click"`) embeds re-lock if a registry update changes the rendered iframe ([#118](https://github.com/social-embed/social-embed/issues/118), [#119](https://github.com/social-embed/social-embed/pull/119)).
- **Built-in provider overrides**: Registering a provider under an existing built-in name (such as overriding `YouTube` to use `youtube-nocookie.com`) now routes through your custom `getIdFromUrl()` and `getEmbedUrlFromId()` while preserving built-in iframe attributes and YouTube Shorts defaults; empty, throwing, or invalid embed URLs fall back cleanly ([#118](https://github.com/social-embed/social-embed/issues/118), [#119](https://github.com/social-embed/social-embed/pull/119)).
- **Provider default dimensions and type exports**: `<o-embed>` honors `EmbedProvider.defaultDimensions` below explicit `width`/`height` attributes or properties and CSS custom properties, widens `OEmbedElement.provider` to `EmbedProvider | undefined`, and re-exports `EmbedProvider`, `EmbedProviderRegistry`, and `ProviderDimensions` from `@social-embed/wc` ([#118](https://github.com/social-embed/social-embed/issues/118), [#119](https://github.com/social-embed/social-embed/pull/119)).

### Bug fixes

- **JS-property sizing and CSS units**: Setting `width` or `height` as JavaScript properties (including React, Lit, and Vue property bindings) now takes precedence over provider defaults, and non-pixel CSS length units (such as `rem` or `vw`) are preserved instead of appended with `px` ([#119](https://github.com/social-embed/social-embed/pull/119)).

## 0.3.0 (2026-12-25)

Pure-ESM release with externalized npm dependencies, a self-contained standalone CDN bundle, SSR-safe registration, opt-in React 19 JSX typing, `::part(iframe)` styling, proportional fixed-pixel scaling, and an opt-in editor interaction guard. Changes below reflect updates since `0.2.0` (replacing `0.3.0-alpha.1` through `0.3.0-alpha.4`).

### Breaking changes

- **Pure ESM package and externalized dependencies**: Drop `dist/OEmbedElement.umd.cjs` and `exports["."].require`, publish `exports["."] = { types, default }` externalizing `lit` (`^3.0.0`) and `@social-embed/lib`, and ship the minified self-contained browser bundle as `dist/OEmbedElement.standalone.js` (`@social-embed/wc/standalone`) ([#107](https://github.com/social-embed/social-embed/pull/107)).
  - Migration: npm bundlers deduplicate `lit` and share one `defaultRegistry` singleton automatically. Replace classic `<script src=".../OEmbedElement.umd.cjs">` and raw un-rewritten `dist/OEmbedElement.js` CDN URLs with `https://esm.sh/@social-embed/wc`, `https://cdn.jsdelivr.net/npm/@social-embed/wc/+esm`, or `dist/OEmbedElement.standalone.js`. For Jest 30 + `jsdom` CJS suites, see [Migration notes](https://social-embed.org/migration/).
- **Opt-in React 19 JSX typing**: Remove the ambient global `JSX.IntrinsicElements` declaration to prevent collisions in non-React JSX projects ([#107](https://github.com/social-embed/social-embed/pull/107)).
  - Migration: add `import type {} from "@social-embed/wc/react";` in a TypeScript declaration file (for example `src/global.d.ts`).

### Enhancements

- **SSR-safe imports and explicit bundler metadata**: Guard top-level `customElements` registration with `typeof customElements !== "undefined"` so importing `@social-embed/wc` without a DOM no longer throws `ReferenceError`, set `useDefineForClassFields: false` explicitly, and declare scoped `"sideEffects"` so bundlers preserve `<o-embed>` registration ([#107](https://github.com/social-embed/social-embed/pull/107)).
- **Iframe CSS part (`::part(iframe)`)**: Add `part="iframe"` to rendered iframes across all providers and generic fallback embeds so callers can style borders, corners, and shadows from outside the Shadow DOM ([#113](https://github.com/social-embed/social-embed/pull/113)).
- **Proportional fixed-pixel scaling**: Emit `height: auto` and `aspect-ratio: <width> / <height>` on fixed-pixel iframes so embeds shrink proportionally inside narrow containers while preserving percentage-width providers such as Spotify (`100%` × `352px`) ([#113](https://github.com/social-embed/social-embed/pull/113)).
- **Opt-in interaction guard for editors**: Add `activation="click"` (default `undefined`, leaving standard embeds immediately interactive with no outline) backed by `ElementInternals` `:state(locked)` and `:state(interactive)`, `activate()`, `lock()`, `isInteractive`, `o-embed-activate` and `o-embed-lock` events (`OEmbedGuardEventDetail`, synchronized on disconnect, `url` changes, and guard disable), slotted light-DOM keyboard handling (ignoring slotted `Enter`/`Space` while keeping `Escape` to lock), `--social-embed-guard-outline` / `--social-embed-guard-outline-offset`, and React `OEmbedJSXAttributes` typing ([#113](https://github.com/social-embed/social-embed/pull/113)).

### Bug fixes

- **Shadow DOM layout in rich-text editors**: Reset `white-space: normal` on `:host` so parent `white-space: pre-wrap` styles (Quill, Lexical, `<pre>`) do not turn Lit template newlines into blank vertical space, and set `max-width: 100%` on the shadow `<iframe>` to prevent horizontal overflow in narrow containers ([#113](https://github.com/social-embed/social-embed/pull/113)).
- **Vimeo iframe permissions**: Include `encrypted-media` in the Vimeo iframe's `allow` attribute to prevent browser Permissions-Policy console warnings ([#113](https://github.com/social-embed/social-embed/pull/113)).

## 0.2.0 (2026-12-24)

First stable release after the `0.1.0-next.*` prerelease series, consolidating Lit 3, decorator-free CDN compatibility, YouTube Shorts portrait sizing, unlisted Vimeo privacy hashes, expanded Wistia support, shadow `<iframe>` layout fixes, and Node.js `>=22` baseline. Changes below reflect updates since `0.1.0-next.17` (replacing `0.2.0-alpha.1`).

### Enhancements

- **Custom providers**: Export `defaultRegistry` from `@social-embed/wc` so custom providers registered on it render directly in `<o-embed>` with `allowfullscreen` and without the generic sandbox, even when using the prebuilt bundle; empty, throwing, or unsafe embed URLs fall back cleanly ([#100](https://github.com/social-embed/social-embed/pull/100)).

### Bug fixes

- **Spotify default size**: Spotify embeds now render at their intended `100%` × `352` dimensions instead of `560` × `315` ([#100](https://github.com/social-embed/social-embed/pull/100)).
- **DailyMotion fullscreen and picture-in-picture**: Restore `fullscreen` and `picture-in-picture` permissions on DailyMotion iframes ([#100](https://github.com/social-embed/social-embed/pull/100)).
- **Duplicate imports**: Importing `@social-embed/wc` or loading the bundle more than once no longer throws a custom-element registration error ([#100](https://github.com/social-embed/social-embed/pull/100)).
- **Packaging and types**: Ship only built outputs in the npm tarball and add TypeScript declarations to `exports["."]` so `node16`, `nodenext`, and `bundler` consumers resolve `<o-embed>` types cleanly ([#100](https://github.com/social-embed/social-embed/pull/100)).

## 0.1.0-next.17 (2026-12-19)

### Enhancements

- **Type exports**: Export the `Dimensions` interface from `@social-embed/wc` so TypeScript callers can type custom default-dimension objects passed to `OEmbedElement.calculateDefaultDimensions()` ([#88](https://github.com/social-embed/social-embed/pull/88)).

### Bug fixes

- **Wistia**: `<o-embed>` now recognizes Wistia account subdomains (such as `https://acme.wistia.com/medias/26sk4lmiix`) and `https://fast.wistia.net/embed/iframe/26sk4lmiix` embed URLs instead of falling back to the generic sandboxed iframe ([#78](https://github.com/social-embed/social-embed/issues/78)).

## 0.1.0-next.16 (2026-12-19)

### Bug fixes

- **Shadow iframe baseline gap**: Render the shadow `<iframe>` with `display: block; border: 0` to eliminate the ~6–8px inline baseline gap and layout shift below `<o-embed>` elements (and phantom vertical scrollbars inside fixed-height `overflow-x: auto` containers) ([#80](https://github.com/social-embed/social-embed/pull/80)).

## 0.1.0-next.15 (2026-12-18)

### Bug fixes

- **Wistia**: `<o-embed>` now renders `fast.wistia.com` and `www.wistia.com` URLs as Wistia embeds. It used to frame the page URL itself in the generic sandboxed iframe. URLs on hosts that only resemble Wistia's, such as `wistiaXcom`, now render through the generic fallback ([#77](https://github.com/social-embed/social-embed/pull/77))

## 0.1.0-next.14 (2026-12-17)

### Breaking changes

- **Node.js 22 or later**: `@social-embed/wc` declares `engines.node` `>=22`; `0.1.0-next.13` and earlier declared `>=18`. Projects on Node.js 18 or 20 stay on an earlier version, or upgrade Node.js first.

_Edited: this entry was added after the release; the release notes left the new Node.js floor out._

### Bug fixes

- **Unlisted Vimeo videos**: `<o-embed>` now keeps the privacy hash of an unlisted Vimeo video, so the embed loads ([#72](https://github.com/social-embed/social-embed/pull/72), [#43](https://github.com/social-embed/social-embed/issues/43); thanks [@Bertg](https://github.com/Bertg))
  - `<o-embed url="https://vimeo.com/123456789/0a1b2c3d4e">` now renders an `<iframe>` with `src="https://player.vimeo.com/video/123456789?h=0a1b2c3d4e"`; it used to render `https://player.vimeo.com/video/123456789`, which the player refuses to load
  - A `player.vimeo.com/video/<id>?h=<hash>` URL keeps its `h` parameter

### Development

- **Releases**: `@social-embed/wc` now shares its version with `@social-embed/lib` and is released from CI through npm trusted publishing ([#74](https://github.com/social-embed/social-embed/issues/74)). It depends on the lib at exactly its own version.

## 0.1.0-next.13 (2026-01-01)

### Enhancements

- **YouTube Shorts support**: Auto-detects Shorts URLs and applies portrait dimensions ([#51](https://github.com/social-embed/social-embed/pull/51))
  - Automatically uses 9:16 portrait dimensions (347×616) for Shorts URLs
  - Respects user-specified dimensions when explicitly set via attributes
  - Uses `getAttribute()` to distinguish between default and user-set values

### Refactoring

- **Decorator-free Lit syntax**: Converted from `@property` decorators to static properties pattern ([#50](https://github.com/social-embed/social-embed/pull/50))
  - Fixes esm.sh GitHub CDN source which failed with "Unsupported decorator location: field"
  - Uses `static properties = { ... }` and `customElements.define()` instead of decorators
  - No functional changes - same component API and behavior

### Development

- **Testing Infrastructure**: Migrated from Web Test Runner to Vitest with Browser testing:
  - Removed Web Test Runner dependencies and configuration
  - Removed old test file (`o-embed_test.ts`)
  - All tests now use Vitest browser testing with Playwright
  
- **Type Safety**: Enhanced test suite with type checking (#42)
  - Added TypeScript type checking to Vitest configuration
  - Support for `.test-d.ts` type tests that validate component types
  - Isolated type checking within the package to prevent cross-package type issues

- **Build System**: TypeScript and module resolution improvements (#45)
  - Updated `moduleResolution` to `"bundler"` for modern tooling compatibility
  - Added `skipLibCheck` to handle third-party type declaration issues
  - Applied Biome 2.0 formatting rules across all source files
  - Improved import organization and code consistency

### Documentation

- **Domain migration**: Documentation links updated from `social-embed.git-pull.com` to `social-embed.org`

- **README overhaul**: Completely revitalized documentation with:
  - Clearer introduction and value proposition
  - Improved installation and usage instructions
  - Enhanced code examples
  - Better formatting and structure

- **Migration Notes**: Added detailed documentation on the migration from Web Test Runner to Vitest, including completed tasks and remaining items.


## 0.1.0-next.12 (2025-01-05)

### Breaking Changes

- **`OEmbedElement.ts`:** Removed usage of the `Provider` enum.
  - Now checks `provider.name` (a string) from `getProviderFromUrl(...)`.
  - Fallback logic for valid but unknown URLs creates a generic `<iframe>`, and invalid URLs produce a "No provider found" message.

### Enhancements

- **Refactored `<o-embed>`** to handle the new approach from `@social-embed/lib`:
  - No direct enum references—just `.name` for recognized providers.
  - Cleaned up dimension logic and error handling.
  - Consolidated `allowfullscreen` checks into a single helper method (`shouldAllowFullscreen()`).

### Tests

- **Added fallback tests**:
  - For unrecognized but valid URLs (renders a plain `<iframe>`).
  - For invalid URLs (renders a "No provider found..." message).
- **Existing YouTube, Vimeo, DailyMotion, EdPuzzle, Loom, Wistia tests** remain valid and updated to confirm the new approach.

## 0.1.0-next.11 (2025-01-01)

_Maintenance release only, no bug fixes or new features._

### Development

- Package manager: [yarn classic] -> [pnpm] (#29)
- @social-embed/lib: From v0.1.0-next.8 to v0.1.0-next.9

[yarn classic]: https://classic.yarnpkg.com/
[pnpm]: https://pnpm.io/

## 0.1.0-next.10 (2024-12-31)

Re-release of 0.1.0-next.9 with `dist/` artifacts included.

## 0.1.0-next.9 (2024-12-31)

**Yanked: Missing build artifacts.**

_Maintenance release only, no bug fixes or new features._

### Development

- @social-embed/lib: From v0.1.0-next.7 to v0.1.0-next.8

## 0.1.0-next.8 (2023-11-25)

### Improvements

- Spotify: Set default height to `352px` (for default player size, #23)

  - Docs: Add example of compat player using `152px` height.

- lit: 3.0.2 -> 3.1.0 (#20)

  See also:

  - https://github.com/lit/lit/blob/lit%403.1.0/packages/lit/CHANGELOG.md
  - https://github.com/lit/lit/blob/lit%403.1.0/packages/lit-html/CHANGELOG.md

- @social-embed/lib: From v0.1.0-next.5 to v0.1.0-next.7

  - Regex improvements

### Development

- vite: 4.5.0 -> 5.0.0 (#21)

  See also:

  - https://vitejs.dev/blog/announcing-vite5
  - https://vitejs.dev/guide/migration
  - https://github.com/vitejs/vite/blob/v5.0.0/packages/vite/CHANGELOG.md
  - https://github.com/vitejs/vite/blob/531d3cb/packages/vite/CHANGELOG.md

- Move from `prettier` to `biome` (#27)
- Move from `eslint` to ~`oxlint` (#26)~ `biome` (#27)

  Faster linting, as it is rust-based.

## 0.1.0-next.7 (2023-11-11)

### Improvements

- lit: 3.0.1 -> 3.0.2 (#16)

  See also:

  - https://github.com/lit/lit/blob/lit%403.0.2/packages/lit/CHANGELOG.md
  - https://github.com/lit/lit/blob/lit-element%403.0.2/packages/lit-element/CHANGELOG.md
  - https://github.com/lit/lit/blob/lit-html%403.0.2/packages/lit-html/CHANGELOG.md

### Development

- Update @web/dev-server-esbuild `0.4.4` -> `1.0.0` ([release notes](https://github.com/modernweb-dev/web/blob/%40web/dev-server-esbuild%401.0.0/packages/dev-server-esbuild/CHANGELOG.md)) (#14)
- Update @web/test-runner + @web/test-runner-puppeteer (#15)

  - @web/test-runner `<0.17.0` -> `^0.18.0` ([release
    notes](https://github.com/modernweb-dev/web/blob/%40web/test-runner%400.18.0/packages/test-runner/CHANGELOG.md))
  - @web/test-runner-puppeteer `<0.14.0` -> `^0.15.0` ([release
    notes](https://github.com/modernweb-dev/web/blob/%40web/test-runner-puppeteer%400.15.0/packages/test-runner-puppeteer/CHANGELOG.md))

## 0.1.0-next.6 (2023-11-01)

- Docs (README): Further README updates in relation to vite

## 0.1.0-next.5 (2023-11-01)

- Docs (README): Fix links and example code

## 0.1.0-next.4 (2023-08-26)

### Breaking changes

- Minimum Node.js version to v18+ (#12)
- Lit 3.0 (#13)

  - https://lit.dev/blog/2023-10-10-lit-3.0/
  - https://lit.dev/blog/2023-10-10-lit-3.0/#lit-3.0

### Development

- Bump lib to v0.1.0-next.5

  Dev package updates

## 0.1.0-next.3 (2023-08-26)

- Prettier: Add css and JS import ordering (#9)
- Bump lib to v0.1.0-next.4

  Lib has improved prettier linting, including css rule and import ordering.

## 0.1.0-next.2 (2023-06-12)

- Include typings

  - Add [vite-plugin-dts](https://github.com/qmhc/vite-plugin-dts)
  - package.json Add back `"typings": "..."`

- Bump lib dependency to v0.1.0-next.3 (Fix typing inclusion in package.json)

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/wc@0.1.0-next.1...@social-embed/wc@0.1.0-next.2)

## 0.1.0-next.1 (2023-06-12)

- Bump lib dependency to v0.1.0-next.2 (adds typings)

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/wc@0.1.0-next.0...@social-embed/wc@0.1.0-next.1)

## 0.1.0-next.0 (2023-06-12)

- Move to `vite` (#8)
- Bump lib dependency to v0.1.0-next.1

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/wc@0.0.5-next.1...@social-embed/wc@0.1.0-next.0)

## 0.0.5-next.1 (2022-11-10)

- Bump `@social-embed/lib` from 0.1.0-next.12 -> 0.0.2-next.1

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/wc@0.0.5-next.0...@social-embed/wc@0.0.5-next.1)

## 0.0.5-next.0 (2022-11-06)

- Move from `tsc` to `rollup` (#43)

  This handles legacy builds and UMD build (for documentation)

  Before hand, `site/` had its own rollup configuration just for handling a UMD
  build.

_Edited: `#43` is a pull request from before this repository was created on 2022-11-12. This repository's #43 is unrelated._

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/wc@0.0.4-next.0...@social-embed/wc@0.0.5-next.0)

## 0.0.4-next.0 (2021-09-25)

Update lit-element to lit

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/wc@0.0.3-next.5...@social-embed/wc@0.0.4-next.0)

## 0.0.3-next.5 (2021-06-03)

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/wc@0.0.3-next.4...@social-embed/wc@0.0.3-next.5)

- DailyMotion: Fix dimension customization

## 0.0.3-next.4 (2021-06-03)

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/wc@0.0.3-next.3...@social-embed/wc@0.0.3-next.4)

- Update lib to @social-embed/lib to ^0.1.0-next.12 to assure
  generic regexes provided.
- Rollup: 2.50.5 -> 2.50.6

## 0.0.3-next.3 (2021-06-02)

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/wc@0.0.3-next.2...@social-embed/wc@0.0.3-next.3)

- Accept css variables in generic iframe embeds

## 0.0.3-next.2 (2021-06-02)

- Update TypeScript 4.2 -> 4.3
- Fallback to iframes for valid URLs not supported in providers

## 0.0.3-next.1 (2021-05-19)

- `<o-embed>` is now a block-level element
- More dimension support, add examples to docs

## 0.0.3-next.0 (2021-05-19)

- Support passing `--social-embed-iframe-width` and
  `--social-embed-iframe-height`

## 0.0.2 (2021-05-16)

- lit-element 2.4.0 -> 2.5.1
  ([changelog](https://github.com/lit/lit-element/blob/2b39872/CHANGELOG.md))

## 0.0.1-next.9 and earlier (2021-04-05)

_Edited: this section was headed "current". `#29` and `#30` are pull requests
from before this repository was created on 2022-11-12; their links pointed at
this repository's unrelated #29 and #30, and were removed._

- Added normal documentation:
  https://social-embed.org/wc/
- #29: Simplify test runner with esbuild. No need to wait for builds to `dist`/
- Disable specRunner (runs before diff outputs on errors, making errosr harder
  to see. Also the `logger.log()` doesn't work from the earlier example.
- #30: Add loom, wistia and edpuzzle
