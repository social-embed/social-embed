---
title: Release notes
description: Latest updates for the @social-embed URL parsing library.
sidebar:
  order: 90
---

## Upcoming release

<!-- _Enter the most recent changes here_ -->

## 0.3.1 (2026-12-26)

Adds default iframe dimensions and registry change subscriptions for custom providers.

### Enhancements

- **`EmbedProvider.defaultDimensions`**: Providers can now declare default iframe dimensions (`ProviderDimensions`) alongside URL parsing so `<o-embed>` sizes custom embeds without manual attributes ([#118](https://github.com/social-embed/social-embed/issues/118), [#119](https://github.com/social-embed/social-embed/pull/119)).
- **`EmbedProviderRegistry.subscribe()`**: Subscribe to registry changes (`register()` and `unregister()`) and receive an unsubscribe callback, enabling UI components and integrations to react to providers registered after initial load ([#118](https://github.com/social-embed/social-embed/issues/118), [#119](https://github.com/social-embed/social-embed/pull/119)).

## 0.3.0 (2026-12-25)

Pure-ESM release dropping the legacy UMD CommonJS build and `exports["."].require`. Changes below reflect updates since `0.2.0` (replacing `0.3.0-alpha.1` through `0.3.0-alpha.4`).

### Breaking changes

- **Pure ESM package**: Drop `dist/lib.umd.cjs` and `exports["."].require`, publishing `exports["."] = { types, default }` (`"type": "module"`, `engines.node >= 22`, `"sideEffects": false`) ([#107](https://github.com/social-embed/social-embed/pull/107)).
  - Migration: switch classic `<script src=".../lib.umd.cjs">` tags to `<script type="module">`, and in Jest 30 + `jsdom` CJS suites run with `NODE_OPTIONS=--experimental-vm-modules` (Node `>=24.9`), configure `babel-jest` with `transformIgnorePatterns`, or migrate to Vitest. See [Migration notes](https://social-embed.org/migration/).

## 0.2.0 (2026-12-24)

First stable release after the `0.1.0-next.*` prerelease series, consolidating the provider registry, YouTube Shorts, unlisted Vimeo privacy hashes, expanded Spotify and Wistia support, and Node.js `>=22` baseline. Changes below reflect updates since `0.1.0-next.17` (replacing `0.2.0-alpha.1`).

### Breaking changes

- **YouTube embed helper**: `getYouTubeEmbedUrlFromId()` now requires a non-empty ID and returns `""` for empty input instead of an invalid `/embed/undefined` URL ([#100](https://github.com/social-embed/social-embed/pull/100)).
  - Migration: pass a non-empty ID, or check for `""` before using the returned URL.
- **Consistent URL length limit**: All built-in providers now enforce the 1000-character limit consistently. Detection and conversion helpers (`canParseUrl()`, `getProviderFromUrl()`, `convertUrlToEmbedUrl()`, `isYouTubeShortsUrl()`) return empty or `false` without throwing, while direct ID and hash extractors throw `Error("URL too long")` ([#100](https://github.com/social-embed/social-embed/pull/100)).
  - Migration: guard URLs over 1000 characters before calling direct extractors, or use `convertUrlToEmbedUrl()` / `canParseUrl()` instead.

### Enhancements

- **Provider registry**: Add `EmbedProviderRegistry.unregister()` to remove a registered provider by name, and export `resolveProviderEmbedUrl()` to convert a URL with an already-matched provider ([#100](https://github.com/social-embed/social-embed/pull/100)).
- **DailyMotion and Spotify API**: Add `getDailyMotionEmbedUrlFromId()` to match sibling providers (keeping `getDailyMotionEmbedFromId()` as a deprecated alias), and export `SpotifyType` for typed Spotify resource results ([#100](https://github.com/social-embed/social-embed/pull/100)).

### Bug fixes

- **URL validation**: Reject look-alike hostnames, invalid schemes, embedded provider links, and malformed trailing characters on EdPuzzle, Loom, and Vimeo URLs; accept EdPuzzle and Loom `/embed/` URLs so repeated conversion is idempotent ([#100](https://github.com/social-embed/social-embed/pull/100)).
- **Empty IDs**: `convertUrlToEmbedUrl()` now returns `""` when a provider cannot extract an ID ([#100](https://github.com/social-embed/social-embed/pull/100)).
- **Packaging and types**: Stop shipping test declarations and broken source maps in the npm tarball, and emit explicit ESM declaration imports so TypeScript `node16`/`nodenext` consumers resolve types cleanly ([#100](https://github.com/social-embed/social-embed/pull/100)).

## 0.1.0-next.17 (2026-12-19)

### Bug fixes

- **Wistia**: `convertUrlToEmbedUrl()` and `wistiaUrlRegex` now match single-label account subdomains (such as `https://acme.wistia.com/medias/26sk4lmiix`) and `https://fast.wistia.net/embed/iframe/26sk4lmiix` embed URLs, so converting an already-converted embed URL stays idempotent. `/embed/iframe` without an ID no longer captures `"iframe"` as the media ID, and malformed schemes (`http:wistia.com/...`), invalid DNS labels, and extra path segments are rejected ([#78](https://github.com/social-embed/social-embed/issues/78)).

## 0.1.0-next.16 (2026-12-19)

### Documentation

- **Package metadata**: Updated `package.json` `description` and `keywords` for npm search discovery (`video-url-parser`, `video-id`, `embed-url`, and supported provider names) ([#80](https://github.com/social-embed/social-embed/pull/80))

## 0.1.0-next.15 (2026-12-18)

### Bug fixes

- **Wistia**: `convertUrlToEmbedUrl()` now recognizes `fast.wistia.com` and `www.wistia.com` URLs. `https://fast.wistia.com/medias/26sk4lmiix` converts to `https://fast.wistia.net/embed/iframe/26sk4lmiix`; it used to return `""`. Hosts that only resemble Wistia's, such as `wistiaXcom`, no longer match ([#77](https://github.com/social-embed/social-embed/pull/77))

## 0.1.0-next.14 (2026-12-17)

### Breaking changes

- **Node.js 22 or later**: `@social-embed/lib` declares `engines.node` `>=22`; `0.1.0-next.11` and earlier declared `>=18`. Projects on Node.js 18 or 20 stay on an earlier version, or upgrade Node.js first.

_Edited: this entry was added after the release; the release notes left the new Node.js floor out._

### Bug fixes

- **Unlisted Vimeo videos**: `convertUrlToEmbedUrl()` now keeps the privacy hash of an unlisted Vimeo video, so the embed loads ([#72](https://github.com/social-embed/social-embed/pull/72), [#43](https://github.com/social-embed/social-embed/issues/43); thanks [@Bertg](https://github.com/Bertg))
  - `https://vimeo.com/123456789/0a1b2c3d4e` now converts to `https://player.vimeo.com/video/123456789?h=0a1b2c3d4e`; it used to convert to `https://player.vimeo.com/video/123456789`, which the player refuses to load
  - A `player.vimeo.com/video/<id>?h=<hash>` URL keeps its `h` parameter
  - New `getVimeoHashFromUrl()` helper returns the hash, or an empty string
  - `getVimeoEmbedUrlFromId()` accepts the hash as an optional second argument
  - `VimeoProvider.getIdFromUrl()` returns `[id, hash]` for these URLs. For a URL without a hash it still returns the ID string

### Development

- **Releases**: `@social-embed/lib` now shares its version with `@social-embed/wc` and is released from CI through npm trusted publishing ([#74](https://github.com/social-embed/social-embed/issues/74)). To line the two up, this package skips `0.1.0-next.12` and `0.1.0-next.13`.

## 0.1.0-next.11 (2026-01-01)

### Enhancements

- **YouTube Shorts support**: Added detection and handling for YouTube Shorts URLs ([#51](https://github.com/social-embed/social-embed/pull/51))
  - New `isYouTubeShortsUrl()` helper to detect `/shorts/VIDEO_ID` patterns
  - New `YOUTUBE_SHORTS_DIMENSIONS` constant for portrait aspect ratio (347×616)
  - Updated `youTubeUrlRegex` to capture Shorts video IDs
  - Fixed regex to properly handle URL fragments (`#`) in addition to query parameters

### Development

- **Type Safety**: Improved test suite with built-in type checking (#42)
  - Added dedicated Vitest configuration with type checking enabled
  - Support for declarative type tests using `.test-d.ts` files
  - Isolated package type checking to prevent cross-package type leakage

- **Build System**: TypeScript and tooling improvements (#45)
  - Updated `moduleResolution` to `"bundler"` for Vite 5+ compatibility
  - Added `skipLibCheck` to avoid third-party type declaration issues
  - Fixed package.json exports to include explicit types field
  - Applied Biome 2.0 formatting with improved import sorting

### Documentation

- **Domain migration**: Documentation links updated from `social-embed.git-pull.com` to `social-embed.org`

- **README overhaul**: Enhanced documentation with:
  - Better explanation of utility functions and their usage
  - Improved installation instructions for different package managers
  - More comprehensive examples for each supported platform
  - Clearer structure and formatting

_Additional details on the next release will go here._

## 0.1.0-next.10 (2025-01-05)

### Breaking Changes

- **Remove `Provider` enum** in favor of a **provider registry** or name-based detection.
  - All references to `Provider.*` are removed.
  - `getProviderFromUrl(url)` now returns an **object** with a `.name` field (e.g. `"YouTube"`) instead of an enum entry.
  - `ProviderIdFunctionMap` and `ProviderIdUrlFunctionMap` no longer needed. Each provider is handled in its own module or by calling `convertUrlToEmbedUrl(url)`.

### Enhancements

- **Flexible provider approach**:
  - Each provider has a consistent shape (`name`, `getIdFromUrl`, `getEmbedUrlFromId`).
  - A new or custom provider can be added to a registry or used independently without updating an enum.
- **Spotify**: Extended detection/embedding beyond just `track`, `album`, `playlist` to **also support** `artist`, `show`, and `episode` links.
- **Improved TSDoc**: Various files now include richer doc comments for Typedoc/TypeDoc generation.

### Tests

- **Refactored unit tests** to remove references to the old `Provider` enum.
- **New tests** confirm that URL detection works with the new registry approach or direct function calls.

## 0.1.0-next.9 (2025-01-01)

_Maintenance release only, no bug fixes or new features._

### Development

- Package manager: [yarn classic] -> [pnpm] (#29)

[yarn classic]: https://classic.yarnpkg.com/
[pnpm]: https://pnpm.io/

## 0.1.0-next.8 (2024-12-31)

### Breaking changes

- Security: Fixes to mitigate polynomial regex expressions (#24)

  - Limit URL lengths for Loom, EdPuzzle, and Wistia

### Development

- Move from `prettier` to `biome` (#27)
- Move from `eslint` to ~`oxc` (#26)~ `biome` (#27)

  Faster linting, as it is rust-based.

## 0.1.0-next.7 (2023-11-25)

### Breaking changes

- Security: Fixes to mitigate polynomial regex expressions (#17)

  - Add plugins: [eslint-plugin-redos-detector] ([redos-detector])

    [eslint-plugin-redos-detector]: https://github.com/tjenkinson/eslint-plugin-redos-detector
    [redos-detector]: https://github.com/tjenkinson/redos-detector

  - lib(matcher): Cap length to prevent some ReDoS vectors
  - Simplify regexes for EdPuzzle, Loom, Spotify, Wistia, YouTube
  - Remove generic URL regex: This regex is difficult to constrain

    - `isValidUrl()`: in favor of using [`URL()`] constructor directly to
      test URL validity.

      [`URL()`]: https://developer.mozilla.org/en-US/docs/Web/API/URL/URL

### Deprecation notice

- Regex patterns will be set to be removed in future releases in favor of
  a typed, URL matching object (interface is to be determined).

## 0.1.0-next.6 (2023-11-25)

_Skipped directly to v0.1.0-next.7_ due to publishing error.

## 0.1.0-next.5 (2023-10-15)

### Breaking changes

- Minimum Node.js version to v18+ (#12)
- Move from [jest] to [vitest]

  [vitest]: https://vitest.dev/guide/
  [jest]: https://jestjs.io/docs/cli

## 0.1.0-next.4 (2023-08-26)

- Prettier: Add css and JS import ordering

## 0.1.0-next.3 (2023-06-12)

- package.json: Add `typings: 'dist/index.d.ts'`

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/lib@0.1.0-next.2...@social-embed/lib@0.1.0-next.3)

## 0.1.0-next.2 (2023-06-12)

- Include typings

  - Add [vite-plugin-dts](https://github.com/qmhc/vite-plugin-dts)

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/lib@0.1.0-next.1...@social-embed/lib@0.1.0-next.2)

## 0.1.0-next.1 (2023-06-12)

- Fix for package.json

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/lib@0.1.0-next.0...@social-embed/lib@0.1.0-next.1)

## 0.1.0-next.0 (2023-06-12)

- Move to `vite` (#8)

See [commits](https://github.com/social-embed/social-embed/compare/@social-embed/lib@0.0.2-next.1...@social-embed/lib@0.1.0-next.0)

## 0.0.2-next.1 (2022-11-10)

- Move `jest` to `devDependencies`

## 0.0.2-next.0 (2022-11-06)

- Move from `tsdx` to `rollup` (#43)

_Edited: `#43` here, and `#30` in the section below, are pull requests from before this repository was created on 2022-11-12. This repository's #43 and #30 are unrelated._

## 0.0.1-next.12 (2021-06-02)

- Add `matcher` helper to generate regex matchers
- Generic URL regular expression

## 0.0.1: next.0 - next.11

- Added normal documentation:
  https://social-embed.org/lib/
- YouTube: Move back to single file
- #30: Add loom, wistia
  and edpuzzle
