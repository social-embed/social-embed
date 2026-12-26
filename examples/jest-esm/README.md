# Jest Native ESM Example

Loads pure-ESM `@social-embed/lib` and `@social-embed/wc` in Jest with `jsdom`,
`transform: {}`, and `NODE_OPTIONS=--experimental-vm-modules`. Verifies URL
conversion, the shared `defaultRegistry` singleton, and Vimeo privacy-hash
rendering.

## Run with local workspace packages

From the repository root:

```console
$ node scripts/test-consumers.mjs --only jest-esm
```

## Run standalone

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install && pnpm test
```
