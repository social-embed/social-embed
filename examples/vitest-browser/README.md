# Vitest Browser Mode Example

Runs `<o-embed>` in headless Chromium via `@vitest/browser-playwright`,
verifying the shared `defaultRegistry` singleton, Spotify `352px` rendered
height, and a custom provider without `sandbox`.

## Run with local workspace packages

From the repository root:

```console
$ node scripts/test-consumers.mjs --only vitest-browser
```

## Run standalone

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install && pnpm exec playwright install chromium && pnpm test
```
