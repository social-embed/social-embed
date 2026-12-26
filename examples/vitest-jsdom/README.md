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

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install
$ pnpm test
```
