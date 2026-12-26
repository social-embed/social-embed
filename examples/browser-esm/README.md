# Browser ESM Example

Playwright Chromium test serving `@social-embed/wc/dist/OEmbedElement.standalone.js`
directly with no bundler and no import map.

Verifies built-in providers (`YouTube`, `Spotify`, `Vimeo`, `DailyMotion`), late
custom-provider registration with `defaultDimensions` (`640×360`), overriding
`YouTube` to `youtube-nocookie.com`, and `unregister()` reverting to the
sandboxed generic fallback.

## Run with local workspace packages

From the repository root:

```console
$ node scripts/test-consumers.mjs --only browser-esm
```

## Run standalone

Requires `@social-embed/lib` and `@social-embed/wc` versions containing
`defaultDimensions`, `subscribe()`, and built-in renderer overrides (after
`0.3.0`). Replace `"0.0.0"` in `package.json` with that version, then install
dependencies and Chromium and run the test:

```console
$ pnpm install && pnpm exec playwright install chromium && pnpm test
```
