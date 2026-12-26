# Jest CommonJS (`require(esm)`) Example

Loads pure-ESM `@social-embed/lib` and `@social-embed/wc` via `require()` in
Jest with `jsdom`, `transform: {}`, and `NODE_OPTIONS=--experimental-vm-modules`
on Node `>=24.9` (the consumer runner skips this fixture on older Node
versions). Verifies URL conversion, the shared `defaultRegistry` singleton, and
Spotify `352` height.

## Run with local workspace packages

From the repository root:

```console
$ node scripts/test-consumers.mjs --only jest-cjs-require-esm
```

## Run standalone

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install && pnpm test
```
