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

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install
$ pnpm test
```
