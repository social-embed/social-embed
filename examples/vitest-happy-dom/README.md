# Vitest (`happy-dom`) Example

Pure-ESM Vitest fixture using `environment: "happy-dom"`. Verifies Vimeo
privacy-hash conversion and `<o-embed>` Shadow DOM rendering. `happy-dom`
disables iframe page loading by default and logs `NotSupportedError` to its page
console when a connected `<iframe>` has a `src` attribute.

## Run with local workspace packages

From the repository root:

```console
$ node scripts/test-consumers.mjs --only vitest-happy-dom
```

## Run standalone

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install && pnpm test
```
