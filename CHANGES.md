---
title: News
---

Here you can find project-wide changes. For more detailed changes:

- [`@social-embed/lib`](https://social-embed.org/lib/release-notes)
- [`@social-embed/wc`](https://social-embed.org/wc/release-notes)

## 0.3.1 (2026-12-26)

Custom-provider release adding default iframe dimensions, reactive registry subscriptions, built-in provider overrides, and JS-property sizing fixes for `@social-embed/lib` and `@social-embed/wc`.

- **Unified release**: `@social-embed/lib` and `@social-embed/wc` ship together at `0.3.1` ([#119](https://github.com/social-embed/social-embed/pull/119)).
- **Highlights since `0.3.0`**: `EmbedProvider.defaultDimensions` (`ProviderDimensions`), `EmbedProviderRegistry.subscribe()`, automatic `<o-embed>` re-renders on late `register()`/`unregister()` with guard re-lock on iframe swaps, built-in provider overrides (such as `YouTube` to `youtube-nocookie.com`) without subclassing, `OEmbedElement.provider` widened to `EmbedProvider | undefined` with type re-exports from `@social-embed/wc`, and explicit JS-property `width`/`height` + CSS unit sizing fixes ([#118](https://github.com/social-embed/social-embed/issues/118), [#119](https://github.com/social-embed/social-embed/pull/119)).
- **Release details**: See [`@social-embed/lib` release notes](https://social-embed.org/lib/release-notes) and [`@social-embed/wc` release notes](https://social-embed.org/wc/release-notes).

## 0.3.0 (2026-12-25)

Pure-ESM release of `@social-embed/lib` and `@social-embed/wc` with externalized npm dependencies, a self-contained browser standalone bundle, opt-in React 19 JSX typing, Shadow DOM styling and editor interaction guard support, and verified standalone integration examples.

- **Unified release**: `@social-embed/lib` and `@social-embed/wc` graduate from `0.3.0-alpha.1`–`0.3.0-alpha.4` to `0.3.0` as pure-ESM packages (`engines.node >= 22`) ([#107](https://github.com/social-embed/social-embed/pull/107)).
- **Highlights since `0.2.0`**: Externalized `lit` and `@social-embed/lib` in `@social-embed/wc` with `@social-embed/wc/standalone` for un-rewritten CDNs, SSR-safe custom-element registration, opt-in `@social-embed/wc/react` JSX types, `::part(iframe)`, proportional fixed-pixel scaling, opt-in `activation="click"` editor guard, shadow DOM `white-space`/`max-width` fixes, Vimeo `encrypted-media` permission, CI-tested consumer fixtures (Node 22/24/26, Bun, Vitest, Jest 30, TypeScript matrix, browser ESM), and standalone Astro, TipTap, Quill, and Lexical examples live on `social-embed.org` ([#107](https://github.com/social-embed/social-embed/pull/107), [#113](https://github.com/social-embed/social-embed/pull/113)).
- **Release details**: See [`@social-embed/lib` release notes](https://social-embed.org/lib/release-notes), [`@social-embed/wc` release notes](https://social-embed.org/wc/release-notes), and [Migration notes](https://social-embed.org/migration/) for breaking changes and inline upgrade steps.

## 0.2.0 (2026-12-24)

First stable release of `@social-embed/lib` and `@social-embed/wc` after the `0.1.0-next.*` prerelease series (`0.1.0-next.0` through `0.1.0-next.17`).

- **Unified release**: `@social-embed/lib` and `@social-embed/wc` ship together at `0.2.0`, require Node.js `>=22`, and are published from CI via npm trusted publishing ([#74](https://github.com/social-embed/social-embed/issues/74)).
- **Highlights since `0.0.x`**: Extensible `EmbedProviderRegistry` with `register()` and `unregister()`, YouTube Shorts detection and portrait dimensions ([#51](https://github.com/social-embed/social-embed/pull/51)), unlisted Vimeo privacy hashes ([#72](https://github.com/social-embed/social-embed/pull/72), [#43](https://github.com/social-embed/social-embed/issues/43)), expanded Spotify and Wistia URL support ([#77](https://github.com/social-embed/social-embed/pull/77), [#78](https://github.com/social-embed/social-embed/issues/78)), Lit 3 and decorator-free CDN compatibility ([#50](https://github.com/social-embed/social-embed/pull/50)), clean npm tarballs and `node16`/`nodenext` TypeScript declarations, and custom-provider rendering in `<o-embed>` ([#100](https://github.com/social-embed/social-embed/pull/100)).
- **Release details**: See [`@social-embed/lib` release notes](https://social-embed.org/lib/release-notes) and [`@social-embed/wc` release notes](https://social-embed.org/wc/release-notes) for breaking changes, inline migrations, and per-package fixes.

## 0.1 (prerelease)

`0.1` is published as `0.1.0-next.N` prereleases. No final `0.1.0` has been released.

_Edited: this section was headed "0.1 (unreleased)". A duplicate "Minimum Node.js version to v18+ (#12)" entry was removed, and the README overhaul entry's `#x` was corrected to `#39`._

### Features and Improvements

- Testing: Add type checking support to test suites (#42)
  - Enables automatic type checking during test runs
  - Ensures type safety across the codebase without separate type-check steps
  - Improved developer experience with fewer manual steps
- **API reference**: Split the `@social-embed/lib` and `@social-embed/wc` API reference into per-symbol pages grouped by provider, with a dedicated API sidebar, live `<o-embed>` previews, Markdown and `{@link}` interlinking, and MDN/TypeScript/Lit built-in type links ([#88](https://github.com/social-embed/social-embed/pull/88))

### Development

- **Tooling**: Upgrade to Biome 2.0 (#45)
  - Migrated configuration from v1 to v2 format
  - Updated ignore patterns to use new glob syntax (`/**` instead of `/`)
  - Fixed TypeScript module resolution for Vite 5+ compatibility
  - Applied new sorting rules for imports and object properties
- **Tooling**: Fix biome.jsonc `$schema` URL typo (`hchema.json` → `schema.json`)
- **Tooling**: Workflow actions moved to their current major releases: `actions/checkout` v7 and `actions/setup-node` v7. Workflow behavior is unchanged.
- **Tooling**: Linting and formatting moved from Biome to oxlint, oxfmt and stylelint. Biome stays only for `.astro` frontmatter, which oxfmt cannot format (#70)
- **Releases**: `@social-embed/lib` and `@social-embed/wc` share one version and are staged on npm from CI through trusted publishing when a `v*` tag is pushed (#74)

### Breaking changes

- Build system: Move to `vite` (#8)
- Docs: Move from docusaurus to `starlight` (#32)
- Package managers: Move from [yarn classic] to [pnpm] (#29)
- Minimum Node.js version to v18+ (#12)
- Minimum Node.js version raised from v18+ to v22+: `@social-embed/lib` and `@social-embed/wc` declare `engines.node` `>=22` from `0.1.0-next.14`. Working on this repository needs `^22.22.2 || ^24.15.0 || >=26`, the floor stylelint 18 sets (#70)
- Move from `prettier` to `biome` (#27)
- Move from `eslint` to ~`oxc` (#26)~ `biome` (#27)

  With eslint:

  ```
  Benchmark 1: yarn lint
    Time (mean ± σ):      7.734 s ±  0.119 s    [User: 10.668 s, System: 1.393 s]
    Range (min … max):    7.559 s …  7.902 s    10 runs
  ```

  With oxc:

  ```
  Benchmark 1: yarn lint
    Time (mean ± σ):      5.284 s ±  0.106 s    [User: 6.894 s, System: 1.065 s]
    Range (min … max):    5.155 s …  5.476 s    10 runs
  ```

  With biome:

  ```
  Benchmark 1: yarn lint
    Time (mean ± σ):     436.9 ms ±   7.7 ms    [User: 390.9 ms, System: 137.9 ms]
    Range (min … max):   429.6 ms … 455.4 ms    10 runs
  ```

- Run prettier across full codebase (#9)

  - Add docs/ to formatting
  - CSS and JS import ordering

[yarn classic]: https://classic.yarnpkg.com/
[pnpm]: https://pnpm.io/

### Infrastructure

- **CI/CD**: Migrate from AWS Amplify to GitHub Actions with S3/CloudFront
  - `deploy-site.yml`: Main site deployment to social-embed.org via S3/CloudFront
  - `cdn-preview.yml`: CDN preview deployments for pull requests
  - Environment protection and author verification for secure deployments
  - More control over build process and deployment configuration

### Docs / Site

- **Library Playground**: Add interactive playground at `/lib/playground` (#52)
  - Test `@social-embed/lib` URL transformations in real-time
  - Shows provider detection, ID extraction, and embed URL generation
  - Provider-scoped URL reroll with seeded RNG for shareable states
  - Library source picker: local build, esm.sh (GitHub/npm), unpkg, jsDelivr
  - Copy buttons for ID and embed URL output
  - URL state serialization for shareable playground links

- **Playground**: Add interactive playground at `/playground` (#49)
  - Live code editor with syntax highlighting (CodeMirror 6)
  - Real-time preview with sandboxed iframe execution
  - Console output panel for debugging (collapsible)
  - CDN source picker: local build, cdn.social-embed.org, jsDelivr, unpkg, esm.sh, custom URL
  - Provider-focused presets: YouTube, Spotify, Vimeo, DailyMotion, Loom
  - URL state serialization for shareable playground links
  - Responsive layout: horizontal on desktop, vertical on mobile

- **Site design improvements** (#49)
  - Consistent header layout across all pages (no layout shifts between sidebar/no-sidebar pages)
  - Theme selector redesign: icon buttons (sun/computer/moon) replacing dropdown
  - Responsive search: icon-only below 1024px for better mobile nav
  - Refreshed OKLCH color palette for badges with proper light/dark contrast

- **Domain migration**: Move from `social-embed.git-pull.com` to `social-embed.org`
  - Updated site URL in Astro config
  - Updated homepage fields in package.json files
  - Updated all documentation links across README and CHANGES files

- Documentation overhaul: Comprehensive README improvements across the project (#39)
  
  - Root, packages/lib, packages/wc, and packages/site README files completely revitalized
  - Enhanced project descriptions, installation guides, and usage examples
  - Added clear value propositions and proper formatting
  - Restructured content for better readability and user experience

- Docs: Refinement and polishing (#18, #19)

  - Sidebar: Convert file from js -> ts
  - Add link back to homepage
  - Add homepage logo
  - Add autogenerated indexes for

    - wc
      - providers
      - configuration attributes
    - lib

- Docusaurus v2 -> v3 (#10)

  - docusaurus 2 -> 3 ([release notes](https://docusaurus.io/blog/releases/3.0))
  - mdx v2 -> v3 ([release notes](https://mdxjs.com/blog/v3/))
  - react 17 -> 18 ([release notes](https://react.dev/blog/2022/03/29/react-v18))
  - react-prism-renderer 1 -> 2 ([changelog](https://github.com/FormidableLabs/prism-react-renderer/blob/prism-react-renderer%402.0.0/packages/prism-react-renderer/CHANGELOG.md))
  - Rewrite configuration docusaurus.config.js -> docusaurus.config.ts, use ESM imports and [`satisfies`](https://www.typescriptlang.org/docs/handbook/release-notes/typescript-4-9.html#the-satisfies-operator)
  - tsconfig: @tsconfig/docusarus -> @docusaurus/tsconfig
  - Remove unused stub blog posts

## 0.0.4

Lit element to lit

## 0.0.3

### wc

New CSS variables:

- `--social-embed-iframe-width`
- `--social-embed-iframe-height`

## 0.0.2

- yarn 1.19.0 -> 1.22.19 (#2)

  See also https://github.com/yarnpkg/yarn/blob/v1.22.19/CHANGELOG.md#master

- Update dev dependencies: karma, eslint, rollup
- Move to monorepo structure
- Switch from karma to web-test-runner to get around import issues
- Decouple library regexes to `packages/lib/`
- Decouple docs to `packages/site/`
- Move documentation to [docusaurus]

  Also redo docs from scratch in Docusaurus 2.0.0-beta.0 -> 2.2.0 (#1)

[typedoc]: https://typedoc.org/
[docusaurus]: https://docusaurus.io/

# Legacy changes

This project was formerly one repository, named `@tony/oembed-component`

## 0.0.1-next.27 (2020-03-25)

- Update dependency packages (rollup, docs, testing)
- DailyMotion: Fix iframe dimensions

## 0.0.1-next.26 (2020-03-24)

- Fix DailyMotion visibility issue, add tests for player

## 0.0.1-next.25 (2020-03-24)

- Export `youTubeUrlRegex`
- Change casing on functions from `URL` -> `Url`
- Make protocol optional
- Add tests for Dailymotion

## 0.0.1-next.24 (2020-03-24)

`convertURLToEmbedURL` -> `convertUrlToEmbedUrl`

```typescript
import { convertUrlToEmbedUrl } from "@tony/oembed-component";

convertUrlToEmbedUrl("https://vimeo.com/134668506"); // https://player.vimeo.com/video/134668506
convertUrlToEmbedUrl("https://youtu.be/FTQbiNvZqaY"); // https://www.youtube.com/embed/FTQbiNvZqaY
```

## 0.0.1-next.23 (2020-03-24)

New all-in-one function to URL to `<iframe>` friendly URL

```typescript
import { convertURLToEmbedURL } from "@tony/oembed-component";

convertURLToEmbedURL("https://vimeo.com/134668506"); // https://player.vimeo.com/video/134668506
convertURLToEmbedURL("https://youtu.be/FTQbiNvZqaY"); // https://www.youtube.com/embed/FTQbiNvZqaY
```

## 0.0.1-next.22 (2020-03-24)

- Typing fix for `getSpotifyEmbedUrlFromIdAndType()`
- YouTube: Support https://youtu.be URLs

## 0.0.1-next.21 (2020-03-24)

Extract spotify regex patterns, ID extraction and embed URL maker

## 0.0.1-next.20 (2020-03-24)

Try to fix a build issue

```typescript
declare global {
  // eslint-disable-next-line
  module JSX {
    interface IntrinsicElements {
      "o-embed": Partial<OEmbedElement>;
    }
  }
}
```

## 0.0.1-next.19 (2020-03-24)

Stab at React support in TypeScript out of the box

```typescript
declare global {
  // eslint-disable-next-line
  declare module JSX {
    interface IntrinsicElements {
      "o-embed": Partial<OEmbedElement>;
    }
  }
}
```

See also: https://www.typescriptlang.org/docs/handbook/jsx.html#intrinsic-elements

## 0.0.1-next.18 (2020-03-24)

Support passing string values to `width`/`height`, e.g. `width="100%"`

Before this `width="100%"` would render as `Nan`.
