# Astro Example

Standalone Astro static site using `@social-embed/lib` and `@social-embed/wc`.

## Run standalone

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install && pnpm dev
```

## Run with local workspace packages

From the repository root:

```console
$ pnpm run dev:example -- astro
```

Run the Playwright E2E suite:

```console
$ node scripts/test-consumers.mjs --only astro
```
