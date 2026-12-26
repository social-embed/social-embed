# Vitest (`jsdom`) Example

Pure-ESM Vitest fixture using `environment: "jsdom"`. Verifies
`defaultRegistry` singleton sharing, late custom-provider registration with
`defaultDimensions` (`640×360`), `unregister()` reverting to the sandboxed
generic iframe, and overriding `YouTube` to `youtube-nocookie.com` (restored in
`afterEach`).

## Run with local workspace packages

From the repository root:

```console
$ node scripts/test-consumers.mjs --only vitest-jsdom
```

## Run standalone

Requires `@social-embed/lib` and `@social-embed/wc` versions containing
`defaultDimensions`, `subscribe()`, and built-in renderer overrides (after
`0.3.0`). Replace `"0.0.0"` in `package.json` with that version, then run:

```console
$ pnpm install && pnpm test
```
