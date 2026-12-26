# Node and Bun Example

Verifies `@social-embed/lib` and `@social-embed/wc` outside a browser DOM under
Node.js and Bun:

- `test-esm.mjs`: ESM imports, Vimeo privacy hashes, DailyMotion detection, and
  custom provider `register()`/`unregister()`.
- `test-require.cjs`: Node `require(esm)` for `@social-embed/lib`.
- `test-ssr.mjs`: importing `@social-embed/wc` without `customElements` and
  confirming the shared `defaultRegistry` singleton.

## Run with local workspace packages

From the repository root:

```console
$ node scripts/test-consumers.mjs --only node-and-bun
```

## Run standalone

Replace `"0.0.0"` in `package.json` with a published version such as `"^0.3.0"`,
then run:

```console
$ pnpm install && pnpm test
```

With [Bun](https://bun.sh/) installed, also run the Bun suite:

```console
$ pnpm run test:bun
```
