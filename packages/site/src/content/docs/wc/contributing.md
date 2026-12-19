---
id: contributing
title: Contributing
pageTitle: "Contributing to @social-embed/wc"
description: Build, test, lint, and develop the @social-embed/wc web component locally.
sidebar:
  order: 90
---

`<o-embed>` lives in `packages/wc` of the [social-embed](https://github.com/social-embed/social-embed) pnpm workspace. [CONTRIBUTING.md](https://github.com/social-embed/social-embed/blob/master/.github/CONTRIBUTING.md) covers the Node versions, the gates every change passes, and the pull request workflow. This page lists the commands for working on the web component.

## Get the code

```console
$ git clone https://github.com/social-embed/social-embed
$ cd social-embed
```

Install the dependencies from the cloned directory:

```console
$ pnpm install
```

The tests run in Chromium through Playwright. Install the browser once:

```console
$ pnpm --filter @social-embed/wc exec playwright install chromium
```

## Build

Vite bundles `src/OEmbedElement.ts` into `dist/` as an ES module and a UMD file, and `tsc` emits the type declarations. The script builds `@social-embed/lib` first, because the bundle includes it:

```console
$ pnpm --filter @social-embed/wc build
```

## Test

Vitest runs the suite in headless Chromium:

```console
$ pnpm --filter @social-embed/wc test
```

## Try it in a page

`packages/wc/index.html` loads the element from source. Start Vite's dev server and open the URL it prints:

```console
$ pnpm --filter @social-embed/wc start
```

## Lint and format

oxlint lints the TypeScript:

```console
$ pnpm run lint
```

oxfmt checks the formatting:

```console
$ pnpm run format:check
```

lit-analyzer checks the Lit templates, which oxlint does not parse:

```console
$ pnpm --filter @social-embed/wc run lint:lit-analyzer
```

## Editor

In VS Code, the [lit-plugin extension](https://marketplace.visualstudio.com/items?itemName=runem.lit-plugin) adds syntax highlighting, type checking and completion inside Lit templates. It uses the same rules as lit-analyzer. The repository's `.vscode/extensions.json` recommends it.
