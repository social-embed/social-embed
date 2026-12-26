# Astro 7 Example

Standalone Astro 7 static site using `@social-embed/lib` and `@social-embed/wc`.

## Run standalone

```console
$ pnpm install
$ pnpm dev
```

## Run with local workspace packages

From the repository root:

```console
$ pnpm run dev:example -- astro
$ node scripts/test-consumers.mjs --only astro
```
